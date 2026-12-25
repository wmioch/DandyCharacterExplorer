/**
 * app.js
 * Main application controller and event handlers
 */

const App = {
    tutorialStorageKey: 'tutorialSeen:v3',
    tutorialCurrentPage: 1,
    tutorialTotalPages: 7,
    lastMachineCalculationDebug: '',
    state: {
        selectedToon: null,
        equippedTrinkets: [], // Array of {trinket, count} objects for stackable trinkets, or just trinkets for non-stackable
        teamMembers: [null, null, null, null, null, null, null],
        teamToons: {}, // Map of toonId to count for team selection
        activeAbilities: [],
        activeItems: [],
        gumballsOutcome: '',
        customBuffIds: [], // Session-only selections from local custom definitions.
        extractingFromMachine: false, // Manual Star Pillow scenario.
        nearbyTwisteds: 0,
        floorEffects: {},
        missingTeamHearts: 0,
        heldItemCount: 0, // Manual inventory snapshot, independent of consumed Item buffs.
        selectedConditionalStat: null,
        skillCheckSuccessRate: 1.0,
        teamSize: 1,  // ← ADD THIS: Calculate based on teamMembers
        machineCompletionCount: 0, // Legacy calculation fallback; each passive now has its own counter
        abilityStacks: {},
        paintBucketBoost: false,
        advancedMode: false,
        floorParity: 'odd',
        panicMode: false,
        debuffs: { slow: 0, confused: 0, tired: 0, illness: 0 },
        customStats: {},
        cards: { techSavvy: false, wellPaced: false, endurance: false, timesUp: false, suppression: false },
        sortBy: 'speed',
        chasePercent: 0,
        sortDirection: 'desc'
    },
    currentStarFilters: {
        skillCheckAmount: 1,
        movementSpeed: 1,
        stamina: 1,
        stealth: 1,
        extractionSpeed: 1
    },

    /**
     * Initialize the application
     */
    async init() {
        console.log('🎪 Initializing Dandy\'s World Character Explorer...');
        
        // Load all game data
        const loaded = await DataLoader.loadAllData();
        if (!loaded) {
            alert('Failed to load game data. Please refresh the page.');
            return;
        }

        // Populate all dropdowns and lists
        this.populateUI();

        // Update star rating counts
        this.updateStarCounts();

        // Initialize star filter defaults (1 star active for each stat)
        this.initializeStarFilters();

        // Attach event listeners
        this.attachEventListeners();
        CustomContent.initUI(this);
        
        // Show Twisted table immediately with default speeds
        const twisteds = DataLoader.getAllTwisteds();
        UI.updateTwistedTable(twisteds, 0, 0); // 0 speeds show everything as red initially
        
        // Auto-select Boxten by default
        const boxten = DataLoader.getToon('boxten');
        if (boxten) {
            this.handleToonChange('boxten');
        }

        this.updateLuckyCoinMenuVisibility();
        this.maybeShowTutorial();
        console.log('✅ Application initialized successfully');
    },

    /**
     * Populate all UI elements with data
     */
    populateUI() {
        UI.populateToonGrid(DataLoader.getAllToons());
        UI.populateTrinketList(DataLoader.getVisibleTrinkets());
        UI.populateTeamDropdowns(DataLoader.getAllToons());
        UI.populateItemsList(DataLoader.getAllItems());
    },

    /**
     * Attach all event listeners
     */
    attachEventListeners() {
        const toonGrid = document.getElementById('toon-grid');
        const percent = document.getElementById('chase-percent');
        const direction = document.getElementById('chase-direction');
        UI.populateLabCards(this.state, () => this.updateDisplay());
        const adjustChase = () => {
            const valid = percent.validity.valid && Number.isFinite(percent.valueAsNumber);
            this.state.chasePercent = valid ? percent.valueAsNumber * (direction.value === 'slower' ? -1 : 1) : 0;
            percent.setAttribute('aria-invalid', String(!valid));
            document.getElementById('chase-help').textContent = valid
                ? 'Enter a net change for all chasing Twisteds.'
                : 'Enter 0 to 100. Original speeds shown.';
            this.updateDisplay();
        };
        percent.addEventListener('input', adjustChase);
        direction.addEventListener('change', adjustChase);
        document.getElementById('reset-chase').addEventListener('click', () => {
            percent.value = '0';
            direction.value = 'slower';
            adjustChase();
        });
        document.getElementById('group-options').addEventListener('change', () => this.updateDisplay());
        document.getElementById('clear-group').addEventListener('click', () => {
            document.querySelectorAll('#group-options input').forEach(input => { input.checked = false; });
            this.updateDisplay();
        });
        document.getElementById('remote-eligible').addEventListener('change', () => this.updateDisplay());
        const cancelToonHold = () => {
            if (this._toonHold) clearTimeout(this._toonHold.timer);
            this._toonHold = null;
        };
        const abandonHold = () => {
            if (this._toonHold) this._handledTouchTeamGesture = { id: this._toonHold.id };
            cancelToonHold();
        };
        document.addEventListener('pointerdown', event => {
            if (event.pointerType === 'touch' && !event.isPrimary) abandonHold();
        }, true);
        // Some touch browsers dispatch a click after a long-press contextmenu.
        // Keep that compatibility click from replacing the player Toon.
        toonGrid.addEventListener('pointerdown', (e) => {
            if (e.pointerType === 'touch' && !e.isPrimary) return;
            cancelToonHold();
            this._suppressToonClick = null;
            this._handledTouchTeamGesture = null;
            const toonItem = e.target.closest('.toon-grid-item');
            this._lastToonPointer = toonItem ? {
                id: toonItem.dataset.toonId,
                type: e.pointerType
            } : null;
            if (e.pointerType === 'touch') {
                const toonId = toonItem?.dataset.toonId;
                if (!e.isPrimary || !toonId) return;
                const hold = { pointerId: e.pointerId, id: toonId, x: e.clientX, y: e.clientY };
                this._toonHold = hold;
                hold.timer = setTimeout(() => {
                    if (this._toonHold !== hold) return;
                    this._handledTouchTeamGesture = { id: toonId };
                    this._suppressToonClick = { ...this._handledTouchTeamGesture };
                    this.handleTeamToonToggle(toonId);
                }, 450);
            }
        });
        toonGrid.addEventListener('pointermove', (e) => {
            const hold = this._toonHold;
            if (hold?.pointerId === e.pointerId && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 10) abandonHold();
        });
        toonGrid.addEventListener('pointerup', cancelToonHold);
        ['pointercancel', 'pointerleave'].forEach(type => toonGrid.addEventListener(type, abandonHold));
        // Toon selection (grid) - left click for player
        toonGrid.addEventListener('click', (e) => {
            const toonItem = e.target.closest('.toon-grid-item');
            if (toonItem) {
                // Check if this is the clear team button
                if (toonItem.classList.contains('clear-team-btn')) {
                    this.handleClearTeam();
                    return;
                }
                
                const toonId = toonItem.dataset.toonId;
                if (toonId) {
                    if (this._suppressToonClick?.id === toonId) {
                        this._suppressToonClick = null;
                        return;
                    }
                    this.handleToonChange(toonId);
                }
            }
        });
        
        // Toon selection (grid) - right click for team
        toonGrid.addEventListener('contextmenu', (e) => {
            const toonItem = e.target.closest('.toon-grid-item');
            if (toonItem && !toonItem.classList.contains('clear-team-btn') && !toonItem.classList.contains('filter-toons-btn')) {
                e.preventDefault(); // Prevent context menu
                const toonId = toonItem.dataset.toonId;
                if (toonId) {
                    if (this._lastToonPointer?.type === 'touch' && this._lastToonPointer.id === toonId) {
                        cancelToonHold();
                        if (this._handledTouchTeamGesture?.id === toonId) return;
                        this._handledTouchTeamGesture = { id: toonId };
                        this._suppressToonClick = { id: toonId };
                    }
                    this.handleTeamToonToggle(toonId);
                }
            }
        });

        // Filter Toons button
        document.getElementById('toon-grid').addEventListener('click', (e) => {
            const filterBtn = e.target.closest('.filter-toons-btn');
            if (filterBtn) {
                this.showStarFilterModal();
                return;
            }
        });

        // Trinket selection (grid clicks)
        document.getElementById('trinket-list').addEventListener('click', (e) => {
            const trinketItem = e.target.closest('.trinket-grid-item');
            if (trinketItem) {
                const trinketId = trinketItem.dataset.trinketId;
                this.handleTrinketToggle(trinketItem, trinketId);
            }
        });
        
        // Trinkets - right click to decrement (stackable trinkets)
        document.getElementById('trinket-list').addEventListener('contextmenu', (e) => {
            const trinketItem = e.target.closest('.trinket-grid-item');
            if (trinketItem) {
                e.preventDefault(); // Prevent context menu
                const trinketId = trinketItem.dataset.trinketId;
                this.handleTrinketDecrement(trinketId);
            }
        });
        
        // Trinket filter
        document.getElementById('trinket-filter-select').addEventListener('change', (e) => {
            this.handleTrinketFilter(e.target.value);
        });

        // Toon filter toggle (removed - no longer exists)

        // Toon star rating filters
        document.querySelectorAll('.star-selector').forEach(star => {
            star.addEventListener('click', () => {
                this.handleToonStarFilter(star);
            });
        });

        // Team member selection
        for (let i = 1; i <= 7; i++) {
            document.getElementById(`team-${i}`).addEventListener('change', (e) => {
                this.handleTeamChange(i - 1, e.target.value);
            });
        }

        // Team abilities (delegated)
        document.getElementById('team-abilities').addEventListener('change', (e) => {
            if (e.target.type === 'checkbox') {
                this.handleAbilityToggle(e.target);
            }
        });

        const itemGrid = document.getElementById('active-items');
        let suppressedItem = null;
        itemGrid.addEventListener('pointerdown', () => { suppressedItem = null; });

        // Items - left click to increment
        itemGrid.addEventListener('click', (e) => {
            const itemDiv = e.target.closest('.item-grid-item');
            if (itemDiv) {
                const itemId = itemDiv.dataset.itemId;
                if (itemId === suppressedItem && e.detail > 0) {
                    suppressedItem = null;
                    return;
                }
                // Native button activation from a keyboard or assistive technology toggles the single use.
                if (itemId === 'gumballs' && e.detail === 0 && this.state.activeItems.some(({ item }) => item.id === itemId)) {
                    this.handleItemDecrement(itemId);
                } else {
                    this.handleItemIncrement(itemId);
                }
            }
        });

        // Items - right click to decrement
        itemGrid.addEventListener('contextmenu', (e) => {
            const itemDiv = e.target.closest('.item-grid-item');
            if (itemDiv) {
                e.preventDefault();
                const itemId = itemDiv.dataset.itemId;
                if (['gumballs', 'valve'].includes(itemId) && (e.pointerType === 'touch' || e.sourceCapabilities?.firesTouchEvents)) {
                    suppressedItem = itemId;
                }
                this.handleItemDecrement(itemId);
            }
        });

        document.getElementById('remove-gumballs').addEventListener('click', event => {
            this.handleItemDecrement('gumballs');
            if (event.detail === 0) itemGrid.querySelector('[data-item-id="gumballs"]')?.focus();
        });

        document.getElementById('gumballs-outcome').addEventListener('change', event => {
            this.state.gumballsOutcome = event.target.value;
            this.updateItemState('gumballs', 1);
            this.updateDisplay();
        });

        document.getElementById('held-item-count').addEventListener('change', (e) => {
            const maxHeld = this.state.selectedToon?.id === 'bassie' ? 4 : 3;
            const selected = Number(e.target.value);
            this.state.heldItemCount = Number.isInteger(selected) ? Math.max(0, Math.min(maxHeld, selected)) : 0;
            this.updateDisplay();
        });

        for (const [id, key] of [['coal-nearby', 'nearbyTwisteds'], ['icing-missing', 'missingTeamHearts']]) {
            document.getElementById(id).addEventListener('change', event => {
                this.state[key] = Number(event.target.value);
                this.updateDisplay();
            });
        }
        const ice = document.getElementById('iced-over');
        const spectator = document.getElementById('spectator-nearby');
        const present = document.getElementById('present-role');
        const applyFloorEffects = () => {
            this.state.floorEffects = { icedOver: ice.checked, spectator: spectator.checked, present: present.value };
            this.updateDisplay();
        };
        [ice, spectator, present].forEach(control => control.addEventListener('change', applyFloorEffects));
        document.getElementById('clear-floor-effects').addEventListener('click', () => {
            ice.checked = spectator.checked = false;
            present.value = '';
            applyFloorEffects();
        });
        document.getElementById('crumby').addEventListener('change', event => {
            this.state.debuffs.crumby = event.target.checked;
            this.updateDisplay();
        });
        document.getElementById('extracting-from-machine').addEventListener('change', event => {
            this.state.extractingFromMachine = event.target.checked;
            this.updateDisplay();
        });

        // Conditional stats
        document.addEventListener('change', (e) => {
            if (e.target.name === 'stat-set') {
                this.handleConditionalStatChange(e.target.value);
            }
        });

        // Skill check slider (column 2 - legacy)
        const skillSlider = document.getElementById('skill-check-slider');
        if (skillSlider) {
            skillSlider.addEventListener('input', (e) => {
                this.handleSkillCheckChange(e.target.value);
            });
        }
        
        // Skill check slider (tab in column 3) - Now using Skill Check Great Rate
        const skillCheckGreatRateSlider = document.getElementById('skill-check-great-rate-slider');
        if (skillCheckGreatRateSlider) {
            skillCheckGreatRateSlider.addEventListener('input', (e) => {
                this.handleSkillCheckGreatRateChange(e.target.value);
            });
        }

        document.getElementById('advanced-mode').addEventListener('click', () => {
            if (this.state.advancedMode && !window.confirm('Turn off Advanced mode? Your custom numbers will be cleared.')) return;
            this.state.advancedMode = !this.state.advancedMode;
            if (!this.state.advancedMode) this.resetCustomStats();
            this.updateDisplay();
            if (this.state.advancedMode) {
                let seen = this.advancedTutorialShown;
                try { seen ||= localStorage.getItem('advancedTutorialSeen:v1') === 'true'; } catch (_) {}
                if (!seen) {
                    this.advancedTutorialShown = true;
                    this.showTutorialModal();
                    this.goToTutorialPage(6);
                    try { localStorage.setItem('advancedTutorialSeen:v1', 'true'); } catch (_) {}
                }
            }
        });
        document.querySelector('.stats-table tbody').addEventListener('change', event => {
            const input = event.target.closest('[data-custom-stat]');
            if (!input || !this.state.advancedMode || !input.reportValidity()) return;
            const key = input.dataset.customStat;
            if (input.value === '') delete this.state.customStats[key];
            else this.state.customStats[key] = Number(input.value) / (key === 'skillCheckChance' ? 100 : 1);
            this.updateDisplay();
        });
        UI.populateScenarioIcons(this.state, () => this.updateDisplay());
        document.getElementById('paint-bucket-boost').addEventListener('change', event => {
            this.state.paintBucketBoost = event.target.checked;
            this.updateDisplay();
        });
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.handleTabSwitch(e.target.dataset.tab);
            });
        });

        // Sort buttons
        document.getElementById('sort-speed').addEventListener('click', () => {
            this.handleSort('speed');
        });
        document.getElementById('sort-name').addEventListener('click', () => {
            this.handleSort('name');
        });

        // Lucky Coin stat selection change
        const luckyCoinSelect = document.getElementById('lucky-coin-stat');
        if (luckyCoinSelect) {
            luckyCoinSelect.addEventListener('change', () => {
                this.updateDisplay(); // Recalculate stats immediately
            });
        }

        // Tutorial modal controls
        const tutorialModal = document.getElementById('tutorial-modal');
        const openTutorialBtn = document.getElementById('open-tutorial-modal');
        const closeTutorialBtn = document.getElementById('close-tutorial-modal');
        const tutorialPrevBtn = document.getElementById('tutorial-prev-btn');
        const tutorialNextBtn = document.getElementById('tutorial-next-btn');
        const tutorialFinishBtn = document.getElementById('tutorial-finish-btn');

        if (openTutorialBtn) {
            openTutorialBtn.addEventListener('click', () => this.showTutorialModal());
        }

        if (closeTutorialBtn) {
            closeTutorialBtn.addEventListener('click', () => this.hideTutorialModal());
        }

        if (tutorialPrevBtn) {
            tutorialPrevBtn.addEventListener('click', () => {
                this.goToTutorialPage(this.tutorialCurrentPage - 1);
            });
        }

        if (tutorialNextBtn) {
            tutorialNextBtn.addEventListener('click', () => {
                this.goToTutorialPage(this.tutorialCurrentPage + 1);
            });
        }

        if (tutorialFinishBtn) {
            tutorialFinishBtn.addEventListener('click', () => this.hideTutorialModal());
        }

        if (tutorialModal) {
            tutorialModal.addEventListener('click', (e) => {
                if (e.target.id === 'tutorial-modal') {
                    this.hideTutorialModal();
                }
            });
        }

        const machineCalculationModal = document.getElementById('machine-calculation-modal');
        const openMachineCalculationBtn = document.getElementById('open-machine-calculation-modal');
        const closeMachineCalculationBtn = document.getElementById('close-machine-calculation-modal');
        const dismissMachineCalculationBtn = document.getElementById('dismiss-machine-calculation-modal');

        if (openMachineCalculationBtn) {
            openMachineCalculationBtn.addEventListener('click', () => this.showMachineCalculationModal());
        }

        if (closeMachineCalculationBtn) {
            closeMachineCalculationBtn.addEventListener('click', () => this.hideMachineCalculationModal());
        }

        if (dismissMachineCalculationBtn) {
            dismissMachineCalculationBtn.addEventListener('click', () => this.hideMachineCalculationModal());
        }

        if (machineCalculationModal) {
            machineCalculationModal.addEventListener('click', (e) => {
                if (e.target.id === 'machine-calculation-modal') {
                    this.hideMachineCalculationModal();
                }
            });
        }

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && tutorialModal && tutorialModal.style.display === 'flex') {
                this.hideTutorialModal();
            }

            if (e.key === 'Escape' && machineCalculationModal && machineCalculationModal.style.display === 'flex') {
                this.hideMachineCalculationModal();
            }
        });
    },

    showMachineCalculationModal() {
        const modal = document.getElementById('machine-calculation-modal');
        const output = document.getElementById('machine-calculation-output');
        if (!modal || !output) return;

        output.textContent = this.lastMachineCalculationDebug || 'No machine calculation has been run yet.';
        modal.style.display = 'flex';
    },

    hideMachineCalculationModal() {
        const modal = document.getElementById('machine-calculation-modal');
        if (!modal) return;

        modal.style.display = 'none';
    },

    maybeShowTutorial() {
        if (!this.hasSeenTutorial()) {
            this.showTutorialModal();
        }
    },

    hasSeenTutorial() {
        try {
            return localStorage.getItem(this.tutorialStorageKey) === 'true';
        } catch (error) {
            console.warn('Tutorial state could not be read from localStorage:', error);
            return false;
        }
    },

    markTutorialSeen() {
        try {
            localStorage.setItem(this.tutorialStorageKey, 'true');
        } catch (error) {
            console.warn('Tutorial state could not be saved to localStorage:', error);
        }
    },

    showTutorialModal() {
        const modal = document.getElementById('tutorial-modal');
        if (!modal) return;

        modal.style.display = 'flex';
        this.goToTutorialPage(1);
    },

    hideTutorialModal() {
        const modal = document.getElementById('tutorial-modal');
        if (!modal) return;

        modal.style.display = 'none';
        this.markTutorialSeen();
    },

    goToTutorialPage(pageNumber) {
        const modal = document.getElementById('tutorial-modal');
        if (!modal) return;

        this.tutorialCurrentPage = pageNumber;

        modal.querySelectorAll('.tutorial-page').forEach(page => {
            page.style.display = parseInt(page.dataset.page) === pageNumber ? 'block' : 'none';
        });

        const title = document.getElementById('tutorial-title');
        const progress = document.getElementById('tutorial-progress');
        const prevBtn = document.getElementById('tutorial-prev-btn');
        const nextBtn = document.getElementById('tutorial-next-btn');
        const finishBtn = document.getElementById('tutorial-finish-btn');
        const currentPage = modal.querySelector(`.tutorial-page[data-page="${pageNumber}"]`);

        if (title && currentPage) {
            title.textContent = currentPage.dataset.title || 'Tutorial';
        }

        if (progress) {
            progress.textContent = `${pageNumber} / ${this.tutorialTotalPages}`;
        }

        if (prevBtn) {
            prevBtn.style.display = pageNumber > 1 ? 'inline-flex' : 'none';
        }

        if (nextBtn) {
            nextBtn.style.display = pageNumber < this.tutorialTotalPages ? 'inline-flex' : 'none';
        }

        if (finishBtn) {
            finishBtn.style.display = pageNumber === this.tutorialTotalPages ? 'inline-flex' : 'none';
        }
    },

    /**
     * Handle toon selection change
     */
    handleToonChange(toonId) {
        this.resetCustomStats();
        this.state.paintBucketBoost = false;
        // Clear player ability states for the previous toon
        if (this.state.selectedToon) {
            this._clearPlayerAbilityStates(this.state.selectedToon);
        }
        
        this.state.selectedToon = DataLoader.getToon(toonId);
        this.state.heldItemCount = Math.min(this.state.heldItemCount, toonId === 'bassie' ? 4 : 3);
        
        // Clear player ability states for the new toon (start fresh)
        if (this.state.selectedToon) {
            this._clearPlayerAbilityStates(this.state.selectedToon);
        }
        
        // Update selected toon in grid
        UI.updateSelectedToonInGrid(toonId);
        this.handleTrinketFilter(document.getElementById('trinket-filter-select').value);
        
        // Reset conditional stat selection
        this.state.selectedConditionalStat = null;
        
        // Show/hide conditional stats selector
        if (this.state.selectedToon && this.state.selectedToon.conditionalStats) {
            UI.showConditionalStats(this.state.selectedToon.conditionalStats);
            this.state.selectedConditionalStat = this.state.selectedToon.conditionalStats[0];
        } else {
            UI.showConditionalStats(null);
        }
        
        this.updateDisplay();
    },
    
    /**
     * Clear player ability states from localStorage
     */
    _clearPlayerAbilityStates(toon) {
        [toon.ability, toon.ability2].filter(Boolean).forEach(ability => {
            if (ability.machineCompletionStackable) delete this.state.abilityStacks[ability.id];
        });
        if (toon.ability && toon.ability.hasToggle && (toon.ability.playerEffect || toon.id === 'waxwell')) {
            localStorage.removeItem(`ability-${toon.ability.id}-state`);
        }
        if (toon.ability2 && toon.ability2.hasToggle && toon.ability2.playerEffect) {
            localStorage.removeItem(`ability-${toon.ability2.id}-state`);
        }
    },

    _findEquippedTrinketEntry(trinketId) {
        return this.state.equippedTrinkets.find(t =>
            (t.trinket ? t.trinket.id === trinketId : t.id === trinketId)
        );
    },

    _getDefaultBoneModifier(trinket) {
        const boneEffect = trinket.effects.find(effect =>
            effect.targetStat === 'movementSpeed' && effect.applicationType === 'multiplicative'
        );
        return boneEffect ? boneEffect.value : 0.25;
    },

    _normalizeBoneStackState(entry, defaultModifier) {
        if (!entry) {
            return [];
        }

        if (Array.isArray(entry.stackModifiers) && entry.stackModifiers.length > 0) {
            entry.count = entry.stackModifiers.length;
            return entry.stackModifiers;
        }

        const currentCount = entry.count || 0;
        entry.stackModifiers = Array(currentCount).fill(defaultModifier);
        entry.count = entry.stackModifiers.length;
        return entry.stackModifiers;
    },

    _calculateNextBoneStackModifier() {
        const BONE_SPEED_CAP = 40;
        const MAX_STACK_MODIFIER = 0.25;
        const EPSILON = 1e-9;
        const currentStats = this.getCalculatedStats();

        if (!currentStats) {
            return { allowed: false, message: 'Select a toon before applying Bone stacks.' };
        }

        const currentWalkSpeed = currentStats.final.walkSpeed;
        const currentRunSpeed = currentStats.final.runSpeed;

        if (currentWalkSpeed >= BONE_SPEED_CAP - EPSILON || currentRunSpeed >= BONE_SPEED_CAP - EPSILON) {
            return {
                allowed: false,
                message: 'Bone cannot stack because Walk or Run Speed is already 40 or higher.'
            };
        }

        const maxWalkModifier = (BONE_SPEED_CAP / currentWalkSpeed) - 1;
        const maxRunModifier = (BONE_SPEED_CAP / currentRunSpeed) - 1;
        const nextModifier = Math.min(MAX_STACK_MODIFIER, maxWalkModifier, maxRunModifier);

        if (nextModifier <= EPSILON) {
            return {
                allowed: false,
                message: 'Bone cannot stack because Walk or Run Speed is already capped.'
            };
        }

        return { allowed: true, modifier: nextModifier };
    },

    _addBoneStack(trinket) {
        const existing = this._findEquippedTrinketEntry('bone');
        const defaultBoneModifier = this._getDefaultBoneModifier(trinket);
        const stackCount = existing
            ? this._normalizeBoneStackState(existing, defaultBoneModifier).length
            : 0;

        if (stackCount >= 10) {
            UI.showToast('Bone is already at the 10 stack limit.');
            return false;
        }

        const nextBoneModifier = this._calculateNextBoneStackModifier();
        if (!nextBoneModifier.allowed) {
            UI.showToast(nextBoneModifier.message);
            console.log(nextBoneModifier.message);
            return false;
        }

        if (existing) {
            const stackModifiers = this._normalizeBoneStackState(existing, defaultBoneModifier);
            stackModifiers.push(nextBoneModifier.modifier);
            existing.count = stackModifiers.length;
        } else {
            this.state.equippedTrinkets.push({
                trinket,
                count: 1,
                stackModifiers: [nextBoneModifier.modifier]
            });
        }

        return true;
    },

    /**
     * Handle trinket grid item toggle
     */
    handleTrinketToggle(trinketItem, trinketId) {
        const trinket = DataLoader.getTrinket(trinketId);
        
        if (trinket.stackable) {
            // For stackable trinkets, increment count (max 10)
            const existing = this._findEquippedTrinketEntry(trinketId);
            
            let didChange = false;

            if (trinketId === 'bone') {
                didChange = this._addBoneStack(trinket);
            } else {
                // For other stackable trinkets, just increment normally
                if (existing) {
                    existing.count = Math.min(existing.count + 1, 10);
                } else {
                    this.state.equippedTrinkets.push({ trinket, count: 1 });
                }
                didChange = true;
            }

            if (!didChange) {
                this.updateDisplay();
                return;
            }

            trinketItem.classList.add('selected');
        } else {
            // For non-stackable trinkets, toggle on/off
            const isEquipped = this.state.equippedTrinkets.some(t => 
                (t.trinket ? t.trinket.id === trinketId : t.id === trinketId)
            );
            
            if (isEquipped) {
                // Remove trinket from list
                this.state.equippedTrinkets = this.state.equippedTrinkets.filter(t => 
                    (t.trinket ? t.trinket.id !== trinketId : t.id !== trinketId)
                );
                trinketItem.classList.remove('selected');
            } else {
                // Add trinket to list (backward compatibility: just the trinket object)
                this.state.equippedTrinkets.push(trinket);
                trinketItem.classList.add('selected');
            }
        }
        
        this.updateDisplay();
        this.updateLuckyCoinMenuVisibility();
    },
    
    /**
     * Handle incrementing a stackable trinket
     */
    handleTrinketIncrement(trinketId) {
        const trinket = DataLoader.getTrinket(trinketId);
        if (!trinket || !trinket.stackable) return;
        
        const existing = this.state.equippedTrinkets.find(t => 
            (t.trinket ? t.trinket.id === trinketId : t.id === trinketId)
        );
        if (existing) {
            existing.count = Math.min(existing.count + 1, 10);
        } else {
            this.state.equippedTrinkets.push({ trinket, count: 1 });
        }
        
        this.updateDisplay();
        this.updateLuckyCoinMenuVisibility();
    },
    
    /**
     * Handle decrementing a stackable trinket or removing a non-stackable trinket
     */
    handleTrinketDecrement(trinketId) {
        const trinket = DataLoader.getTrinket(trinketId);
        if (!trinket) return;
        
        if (trinket.stackable) {
            // For stackable trinkets, decrement count
            const existing = this._findEquippedTrinketEntry(trinketId);
            if (existing) {
                if (trinketId === 'bone') {
                    const defaultBoneModifier = this._getDefaultBoneModifier(trinket);
                    const stackModifiers = this._normalizeBoneStackState(existing, defaultBoneModifier);
                    stackModifiers.pop();
                    existing.count = stackModifiers.length;
                } else {
                    existing.count = Math.max(existing.count - 1, 0);
                }

                if (existing.count === 0) {
                    // Remove from equipped trinkets when count reaches 0
                    this.state.equippedTrinkets = this.state.equippedTrinkets.filter(t => 
                        !t.trinket || t.trinket.id !== trinketId
                    );
                }
            }
        } else {
            // For non-stackable trinkets, simply remove them
            this.state.equippedTrinkets = this.state.equippedTrinkets.filter(t => 
                (t.trinket ? t.trinket.id !== trinketId : t.id !== trinketId)
            );
        }
        
        this.updateDisplay();
    },
    
    /**
     * Handle trinket filter change
     */
    handleTrinketFilter(category) {
        const toon = this.state.selectedToon;
        const builds = {
            walk: ['dog_plush', 'speedy_shoes', 'Walk faster to save stamina for sprints.'],
            run: ['pink_bow', 'speedy_shoes', 'Boost running speed to escape a chase.'],
            checks: ['magnifying_glass', 'participation_award', 'Get more frequent, stronger Skill Checks at the cost of a smaller window.'],
            balanced: ['pink_bow', 'magnifying_glass', 'Run faster and gain more from Skill Checks with a smaller window.'],
            window: ['thinking_cap', 'pink_bow', 'Widen the Skill Check window and run faster.']
        };
        const build = builds[toon?.trinketBuild];
        const picks = build ? build.slice(0, 2).map(id => DataLoader.getTrinket(id)) : [];
        const filter = document.getElementById('trinket-filter-select');
        const unavailable = picks.length !== 2 || picks.some(item => !item || item.hidden);
        filter.querySelector('[value="recommended"]').disabled = unavailable;
        if (unavailable && category === 'recommended') {
            category = filter.value = 'all';
        }
        const recommended = category === 'recommended';
        document.getElementById('trinket-picks').hidden = !recommended;
        if (recommended) {
            const label = toon.developerOnly ? 'Explorer example' : 'Suggested pair';
            document.getElementById('pick-heading').textContent = label + ' for ' + toon.name;
            document.getElementById('pick-pair').textContent = picks.map(item => item.name).join(' + ');
            document.getElementById('pick-reason').textContent = build[2];
        }
        const trinkets = document.querySelectorAll('.trinket-grid-item');
        const mergedMachineCategories = new Set(['extractionSpeed', 'skillCheckAmount']);

        trinkets.forEach(trinket => {
            const trinketCategories = (trinket.dataset.category || '').split(/\s+/).filter(Boolean);
            const showMergedMachineCategory = category === 'machineStats'
                && trinketCategories.some(trinketCategory => mergedMachineCategories.has(trinketCategory));

            if (recommended ? picks.some(item => item.id === trinket.dataset.trinketId)
                : category === 'all' || showMergedMachineCategory || trinketCategories.includes(category)) {
                trinket.style.display = 'block';
            } else {
                trinket.style.display = 'none';
            }
        });
    },

    getLuckyCoinEffects() {
        const select = document.getElementById('lucky-coin-stat');
        const stat = select ? select.value : 'movementSpeed';
        const effect = {
            targetStat: stat,
            value: 0.12,
            applicationType: 'multiplicative'
        };
        // The Skill Check roll boosts window size and chance. Its chance boost is
        // 12 percentage points (25% to 37%), rather than 12% of the base chance.
        return stat === 'skillCheckSize'
            ? [effect, { targetStat: 'skillCheckChance', value: 0.12, applicationType: 'additive' }]
            : [effect];
    },

    /**
     * Handle toon filter toggle (expand/collapse)
     */
    handleToonFilterToggle() {
        const header = document.getElementById('toon-filter-toggle');
        const content = document.getElementById('toon-filter-content');

        if (content.style.display === 'none' || content.style.display === '') {
            content.style.display = 'block';
            header.classList.add('expanded');
        } else {
            content.style.display = 'none';
            header.classList.remove('expanded');
        }
    },

    /**
     * Handle toon star rating filter changes
     * Shows only toons with star rating >= selected minimum for each stat (AND logic)
     */
    handleToonStarFilter(clickedStar = null) {
        // If a star was clicked, update the selection for that ability (legacy - not used in modal system)
        if (clickedStar) {
            const ability = clickedStar.closest('.star-rating-selector').dataset.ability;
            const clickedRating = parseInt(clickedStar.dataset.stars);

            // Update visual state - mark clicked star and all lower ratings as active
            const selector = clickedStar.closest('.star-rating-selector');
            selector.querySelectorAll('.star-selector').forEach(star => {
                const starRating = parseInt(star.dataset.stars);
                if (starRating <= clickedRating) {
                    star.classList.add('active');
                } else {
                    star.classList.remove('active');
                }
            });
        }

        // Get minimum ratings for each ability from currentStarFilters
        const abilityMinRatings = {
            movementSpeed: this.currentStarFilters.movementSpeed,
            stealth: this.currentStarFilters.stealth,
            extractionSpeed: this.currentStarFilters.extractionSpeed,
            stamina: this.currentStarFilters.stamina,
            skillCheckAmount: this.currentStarFilters.skillCheckAmount
        };

        const toonItems = document.querySelectorAll('.toon-grid-item');

        toonItems.forEach(item => {
            if (item.classList.contains('clear-team-btn') || item.classList.contains('filter-toons-btn')) {
                return; // Skip the buttons
            }

            const toonId = item.dataset.toonId;
            if (!toonId) return;

            const toon = DataLoader.getToon(toonId);
            if (!toon) return;

            // Check if toon matches ALL minimum rating filters (AND logic)
            let shouldShow = true;

            // Check Movement Speed (uses max of walkSpeed and runSpeed)
            const movementStars = Math.max(
                toon.starRatings.walkSpeed,
                toon.starRatings.runSpeed
            );
            if (movementStars < abilityMinRatings.movementSpeed) {
                shouldShow = false;
            }

            // Check Stealth
            if (shouldShow && toon.starRatings.stealth < abilityMinRatings.stealth) {
                shouldShow = false;
            }

            // Check Extraction Speed
            if (shouldShow && toon.starRatings.extractionSpeed < abilityMinRatings.extractionSpeed) {
                shouldShow = false;
            }

            // Check Stamina
            if (shouldShow && toon.starRatings.stamina < abilityMinRatings.stamina) {
                shouldShow = false;
            }

            // Check Skill Check Amount
            if (shouldShow && toon.starRatings.skillCheckAmount < abilityMinRatings.skillCheckAmount) {
                shouldShow = false;
            }

            item.style.display = shouldShow ? 'block' : 'none';
        });
    },

    /**
     * Get minimum rating for a specific ability based on current filters
     * @param {string} ability - The ability name (e.g., 'movementSpeed', 'stamina')
     * @returns {number} Minimum star rating (1-5, defaults to 1)
     */
    _getMinRatingForAbility(ability) {
        return this.currentStarFilters[ability] || 1;
    },

    /**
     * Initialize star filter defaults (1 star active for each stat)
     */
    initializeStarFilters() {
        document.querySelectorAll('.star-rating-selector').forEach(selector => {
            // Set the first star as active by default
            const firstStar = selector.querySelector('.star-selector[data-stars="1"]');
            if (firstStar) {
                firstStar.classList.add('active');
            }
        });
    },

    /**
     * Update star rating counts
     */
    updateStarCounts() {
        const starCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
        const allToons = DataLoader.getAllToons();

        // Count toons by their maximum star rating
        allToons.forEach(toon => {
            const maxStars = Math.max(
                toon.starRatings.walkSpeed,
                toon.starRatings.runSpeed,
                toon.starRatings.stealth,
                toon.starRatings.extractionSpeed,
                toon.starRatings.stamina,
                toon.starRatings.skillCheckAmount
            );
            starCounts[maxStars]++;
        });

        // Update the count displays
        for (let i = 1; i <= 5; i++) {
            const countElement = document.getElementById(`star-${i}-count`);
            if (countElement) {
                countElement.textContent = `(${starCounts[i]})`;
            }
        }
    },

    /**
     * Handle team member selection change
     */
    handleTeamChange(slot, toonId) {
        this.state.teamMembers[slot] = toonId ? DataLoader.getToon(toonId) : null;
        
        // Update team size based on active team members (including player)
        this.state.teamSize = 1 + this.state.teamMembers.filter(t => t !== null).length;
        
        this._reconcileActiveTeamAbilities();
        
        // Update team abilities list
        UI.updateTeamAbilities(this.state.teamMembers.filter(t => t !== null), this.state.activeAbilities);
        
        this.updateDisplay();
    },
    
    /**
     * Handle team toon toggle (right click on toon grid)
     */
    handleTeamToonToggle(toonId) {
        const currentCount = this.state.teamToons[toonId] || 0;
        
        // Max 7 team members total (8 including player)
        const totalTeamMembers = Object.values(this.state.teamToons).reduce((sum, count) => sum + count, 0);
        
        if (totalTeamMembers >= 7) {
            // Can't add more, already at 7
            UI.showToast('Team is full (7 members maximum, 8 including player)');
            return;
        }
        
        // Increment count (max 7 total)
        const newCount = currentCount + 1;
        this.state.teamToons[toonId] = newCount;
        
        // Update team members array from teamToons map
        this.updateTeamMembersFromToons();
        
        // Update display
        this.updateDisplay();
    },
    
    /**
     * Handle clear team button click
     */
    handleClearTeam() {
        this.state.teamToons = {};
        this.state.teamMembers = [null, null, null, null, null, null, null];
        this.state.activeAbilities = [];
        this.state.teamSize = 1;  // Just the player toon, no team members

        // Update UI
        UI.updateTeamToonSelection(this.state.teamToons, this.state.selectedToon ? this.state.selectedToon.id : null);
        UI.updateTeamAbilities([], this.state.activeAbilities);

        this.updateDisplay();
    },

    /**
     * Show star filter modal
     */
    showStarFilterModal() {
        const modal = document.getElementById('star-filter-modal');
        modal.style.display = 'flex';

        // Sync current filter state to modal
        this.syncFiltersToModal();

        // Add event listeners dynamically (in case they weren't set up properly)
        this.setupModalEventListeners();
    },

    /**
     * Setup modal event listeners
     */
    setupModalEventListeners() {
        // Close button
        const closeBtn = document.getElementById('close-star-modal');
        if (closeBtn) {
            closeBtn.onclick = () => this.hideStarFilterModal();
        }

        // Click outside to close
        const modal = document.getElementById('star-filter-modal');
        if (modal) {
            modal.onclick = (e) => {
                if (e.target.id === 'star-filter-modal') {
                    this.hideStarFilterModal();
                }
            };
        }

        // Apply button
        const applyBtn = document.getElementById('apply-star-filters');
        if (applyBtn) {
            applyBtn.onclick = () => {
                this.applyStarFilters();
                this.hideStarFilterModal();
            };
        }

        // Reset button
        const resetBtn = document.getElementById('reset-star-filters');
        if (resetBtn) {
            resetBtn.onclick = () => {
                this.resetStarFilters();
            };
        }

        // Star selectors
        document.querySelectorAll('#star-filter-modal .star-selector').forEach(star => {
            star.onclick = () => {
                this.handleModalStarFilter(star);
            };
        });
    },

    /**
     * Hide star filter modal
     */
    hideStarFilterModal() {
        const modal = document.getElementById('star-filter-modal');
        modal.style.display = 'none';
    },

    /**
     * Sync current filter state to modal display
     */
    syncFiltersToModal() {
        const abilities = ['skillCheckAmount', 'movementSpeed', 'stamina', 'stealth', 'extractionSpeed'];

        abilities.forEach(ability => {
            const minRating = this.currentStarFilters[ability];
            const selector = document.querySelector(`#star-filter-modal .star-rating-selector[data-ability="${ability}"]`);

            if (selector) {
                selector.querySelectorAll('.star-selector').forEach(star => {
                    const starRating = parseInt(star.dataset.stars);
                    if (starRating <= minRating) {
                        star.classList.add('active');
                    } else {
                        star.classList.remove('active');
                    }
                });
            }
        });
    },

    /**
     * Handle star filter clicks in modal
     */
    handleModalStarFilter(clickedStar) {
        const ability = clickedStar.closest('.star-rating-selector').dataset.ability;
        const clickedRating = parseInt(clickedStar.dataset.stars);

        // Update visual state - mark clicked star and all lower ratings as active
        const selector = clickedStar.closest('.star-rating-selector');
        selector.querySelectorAll('.star-selector').forEach(star => {
            const starRating = parseInt(star.dataset.stars);
            if (starRating <= clickedRating) {
                star.classList.add('active');
            } else {
                star.classList.remove('active');
            }
        });
    },

    /**
     * Apply filters from modal to main filter system
     */
    applyStarFilters() {
        // Store the current filter selections from modal
        this.currentStarFilters = {};
        const abilities = ['skillCheckAmount', 'movementSpeed', 'stamina', 'stealth', 'extractionSpeed'];

        abilities.forEach(ability => {
            const modalSelector = document.querySelector(`#star-filter-modal .star-rating-selector[data-ability="${ability}"]`);
            if (modalSelector) {
                const activeStars = modalSelector.querySelectorAll('.star-selector.active');
                const maxActiveRating = Math.max(...Array.from(activeStars).map(star => parseInt(star.dataset.stars)), 0);
                this.currentStarFilters[ability] = maxActiveRating;
            }
        });

        // Apply the filtering
        this.handleToonStarFilter();
    },

    /**
     * Reset all star filters
     */
    resetStarFilters() {
        // Reset modal stars
        document.querySelectorAll('#star-filter-modal .star-selector').forEach(star => {
            const rating = parseInt(star.dataset.stars);
            if (rating === 1) {
                star.classList.add('active');
            } else {
                star.classList.remove('active');
            }
        });

        // Reset main filter stars
        document.querySelectorAll('.star-selector:not(#star-filter-modal .star-selector)').forEach(star => {
            const rating = parseInt(star.dataset.stars);
            if (rating === 1) {
                star.classList.add('active');
            } else {
                star.classList.remove('active');
            }
        });

        // Apply the reset filtering
        this.handleToonStarFilter();
    },
    
    /**
     * Update team members array from teamToons map
     */
    updateTeamMembersFromToons() {
        // Clear team members
        this.state.teamMembers = [null, null, null, null, null, null, null];
        
        // Populate from teamToons
        let index = 0;
        for (const [toonId, count] of Object.entries(this.state.teamToons)) {
            const toon = DataLoader.getToon(toonId);
            for (let i = 0; i < count && index < 7; i++) {
                this.state.teamMembers[index++] = toon;
            }
        }
        
        // Update team size based on active team members (including player)
        this.state.teamSize = 1 + this.state.teamMembers.filter(t => t !== null).length;
        
        this._reconcileActiveTeamAbilities();

        // Update team abilities list
        UI.updateTeamAbilities(this.state.teamMembers.filter(t => t !== null), this.state.activeAbilities);
    },

    /**
     * Retain no more active ability instances than the current team provides.
     */
    _reconcileActiveTeamAbilities() {
        const availableAbilityCounts = new Map();
        this.state.teamMembers.forEach(toon => {
            if (!toon) return;
            [toon.ability, toon.ability2].forEach(ability => {
                if (ability && ability.teamEffect) {
                    availableAbilityCounts.set(ability.id, (availableAbilityCounts.get(ability.id) || 0) + 1);
                }
            });
        });

        this.state.activeAbilities = this.state.activeAbilities.filter(ability => {
            const remaining = availableAbilityCounts.get(ability.id) || 0;
            if (remaining === 0) return false;
            availableAbilityCounts.set(ability.id, remaining - 1);
            return true;
        });
    },

    /**
     * Handle ability checkbox toggle
     */
    handleAbilityToggle(checkbox) {
        const abilityId = checkbox.value;
        
        // Find the ability from team members (check both ability and ability2)
        let ability = null;
        for (const toon of this.state.teamMembers) {
            if (!toon) continue;
            
            if (toon.ability && toon.ability.id === abilityId) {
                ability = toon.ability;
                break;
            }
            if (toon.ability2 && toon.ability2.id === abilityId) {
                ability = toon.ability2;
                break;
            }
        }
        
        if (!ability) return;
        
        if (checkbox.checked) {
            // Add one instance of this ability
            this.state.activeAbilities.push(ability);
        } else {
            // Remove one instance of this ability
            const index = this.state.activeAbilities.findIndex(a => a.id === abilityId);
            if (index !== -1) {
                this.state.activeAbilities.splice(index, 1);
            }
        }
        
        this.updateDisplay();
    },

    /**
     * Handle item increment (left click)
     */
    handleItemIncrement(itemId) {
        // Get current count
        const existingItem = this.state.activeItems.find(i => i.item.id === itemId);
        const currentCount = existingItem ? existingItem.count : 0;
        
        const newCount = itemId === 'valve' ? 1 - currentCount
            : Math.min(currentCount + 1, itemId === 'gumballs' ? 1 : 10);
        // Selecting another use clears the current Slow snapshot, not future Slow sources.
        if (itemId === 'eject_button' && newCount > currentCount) {
            this.state.debuffs.slow = 0;
        }
        
        this.updateItemState(itemId, newCount);
        this.updateDisplay();
    },

    /**
     * Handle item decrement (right click)
     */
    handleItemDecrement(itemId) {
        // Get current count
        const existingItem = this.state.activeItems.find(i => i.item.id === itemId);
        const currentCount = existingItem ? existingItem.count : 0;
        
        // Decrement (min 0)
        const newCount = Math.max(currentCount - 1, 0);
        
        this.updateItemState(itemId, newCount);
        this.updateDisplay();
    },

    /**
     * Update item state
     */
    updateItemState(itemId, count) {
        // Remove existing entry
        this.state.activeItems = this.state.activeItems.filter(i => i.item.id !== itemId);
        
        if (count === 0 && itemId === 'gumballs') {
            this.state.gumballsOutcome = '';
        }

        if (count > 0) {
            const item = DataLoader.getItem(itemId);
            if (item) {
                const selectedItem = itemId === 'gumballs'
                    ? { ...item, effects: item.randomOutcomes?.find(outcome => outcome.id === this.state.gumballsOutcome)?.effects || [] }
                    : item;
                this.state.activeItems.push({ item: selectedItem, count });
            }
        }
    },

    /**
     * Handle conditional stat selection change
     */
    handleConditionalStatChange(statSetId) {
        if (this.state.selectedToon && this.state.selectedToon.conditionalStats) {
            this.state.selectedConditionalStat = this.state.selectedToon.conditionalStats
                .find(s => s.id === statSetId);
            if (this.state.selectedToon.id === 'razzle_dazzle') {
                this.state.floorParity = statSetId === 'razzle_dazzle_even' ? 'even' : 'odd';

            }
            this.updateDisplay();
        }
    },

    resetCustomStats() {
        this.state.customStats = {};
        document.querySelectorAll('[data-custom-stat]').forEach(input => { input.value = ''; });
    },

    /**
     * Handle skill check slider change
     */
    handleSkillCheckChange(value) {
        this.state.skillCheckSuccessRate = parseInt(value) / 100;
        
        // Update both skill check displays (column 2 and tab in column 3)
        const skillCheckValue = document.getElementById('skill-check-value');
        const skillCheckValueTab = document.getElementById('skill-check-value-tab');
        if (skillCheckValue) skillCheckValue.textContent = `${value}%`;
        if (skillCheckValueTab) skillCheckValueTab.textContent = `${value}%`;
        
        // Sync slider values
        const skillSlider = document.getElementById('skill-check-slider');
        const skillSliderTab = document.getElementById('skill-check-slider-tab');
        if (skillSlider) skillSlider.value = value;
        if (skillSliderTab) skillSliderTab.value = value;
        
        this.updateDisplay();
    },

    /**
     * Handle skill check great rate slider change
     */
    handleSkillCheckGreatRateChange(value) {
        this.state.skillCheckSuccessRate = parseInt(value) / 100;
        
        // Update the Skill Check Great Rate display value
        const greatRateValue = document.getElementById('skill-check-great-rate-value');
        if (greatRateValue) {
            greatRateValue.textContent = `${value}%`;
        }
        
        this.updateDisplay();
    },

    /**
     * Handle sort button clicks
     */
    handleSort(sortBy) {
        // Toggle direction if clicking the same sort button
        if (this.state.sortBy === sortBy) {
            this.state.sortDirection = this.state.sortDirection === 'desc' ? 'asc' : 'desc';
        } else {
            // New sort, default to descending for speed, ascending for name
            this.state.sortBy = sortBy;
            this.state.sortDirection = sortBy === 'speed' ? 'desc' : 'asc';
        }
        
        // Update active button
        document.querySelectorAll('.sort-btn').forEach(btn => btn.classList.remove('active'));
        const activeBtn = document.getElementById(`sort-${sortBy}`);
        activeBtn.classList.add('active');
        
        // Update button text with direction indicator
        if (sortBy === 'speed') {
            activeBtn.textContent = `Fastest ${this.state.sortDirection === 'desc' ? '▼' : '▲'}`;
        } else {
            activeBtn.textContent = `Name ${this.state.sortDirection === 'desc' ? '▼' : '▲'}`;
        }
        
        // Get twisteds and sort
        let twisteds = [...DataLoader.getAllTwisteds()];
        
        if (sortBy === 'speed') {
            // Sort by Normal Run speed, with Normal Walk speed as secondary sort
            if (this.state.sortDirection === 'desc') {
                twisteds.sort((a, b) => {
                    if (!!a.noChase !== !!b.noChase) return a.noChase ? 1 : -1;
                    const runDiff = b.speeds.normal.run - a.speeds.normal.run;
                    if (runDiff !== 0) return runDiff;
                    return b.speeds.normal.walk - a.speeds.normal.walk;
                });
            } else {
                twisteds.sort((a, b) => {
                    if (!!a.noChase !== !!b.noChase) return a.noChase ? 1 : -1;
                    const runDiff = a.speeds.normal.run - b.speeds.normal.run;
                    if (runDiff !== 0) return runDiff;
                    return a.speeds.normal.walk - b.speeds.normal.walk;
                });
            }
        } else {
            // Sort by name
            if (this.state.sortDirection === 'desc') {
                twisteds.sort((a, b) => b.name.localeCompare(a.name));
            } else {
                twisteds.sort((a, b) => a.name.localeCompare(b.name));
            }
        }
        
        // Update table (pass pre-sorted array)
        const stats = this.getCalculatedStats();
        const panicStats = this.getCalculatedStats(true);
        const hasPullToy = this.state.equippedTrinkets.some(entry => (entry.trinket || entry).id === 'pull_toy');
        const openingStats = hasPullToy ? this.getCalculatedStats(false, true) : null;
        if (stats) {
            UI.updateTwistedTable(twisteds, stats.final.walkSpeed, stats.final.runSpeed, true, panicStats?.final, this.state.cards.suppression, openingStats?.final, -this.state.cards.labChase || this.state.chasePercent);
        } else {
            UI.updateTwistedTable(twisteds, 0, 0, true);
        }
    },
    
    /**
     * Handle tab switching
     */
    handleTabSwitch(tabId) {
        document.getElementById('chase-adjustment').hidden = !['twisted-speed', 'twisted-group'].includes(tabId);
        // Remove active class from all tabs and content
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.remove('active');
        });
        
        // Add active class to selected tab and content
        const selectedBtn = document.querySelector(`[data-tab="${tabId}"]`);
        const selectedContent = document.getElementById(`tab-${tabId}`);
        
        if (selectedBtn) selectedBtn.classList.add('active');
        if (selectedContent) selectedContent.classList.add('active');
    },

    /**
     * Get calculated stats for current state
     */
    getCalculatedStats(panicMode = false, floorOpening = false) {
        if (!this.state.selectedToon) {
            return null;
        }
    
        // Count team size (player toon + team members)
        const teamSize = 1 + this.state.teamMembers.filter(t => t !== null).length;
    
        // Copy equipped trinkets for calculation
        let trinketsForCalc = [...this.state.equippedTrinkets.filter(t => t !== null)];
    
        // Inject Lucky Coin effect if equipped
        const luckyCoinEntry = trinketsForCalc.find(t => (t.trinket ? t.trinket.id : t.id) === 'lucky_coin');
        if (luckyCoinEntry) {
            const baseLuckyCoin = DataLoader.getTrinket('lucky_coin');
            const luckyCoinForCalc = { ...baseLuckyCoin, effects: this.getLuckyCoinEffects() };
            trinketsForCalc = trinketsForCalc.map(t =>
                (t.trinket ? t.trinket.id : t.id) === 'lucky_coin' ? luckyCoinForCalc : t
            );
        }
    
        return Calculator.calculateFinalStats(
            this.state.selectedToon,
            trinketsForCalc,
            [...this.state.activeAbilities, ...CustomContent.activeBuffs(this.state.customBuffIds)],
            this.state.activeItems,
            this.state.selectedConditionalStat,
            teamSize,
            this.state.machineCompletionCount,
            {
                floorParity: this.state.floorParity,
                panicMode,
                floorOpening,
                nearbyTwisteds: this.state.nearbyTwisteds,
                missingTeamHearts: this.state.missingTeamHearts,
                heldItemCount: this.state.heldItemCount,
                extractingFromMachine: this.state.extractingFromMachine,
                abilityStacks: this.state.abilityStacks,
                debuffs: this.state.debuffs,
                customStats: this.state.customStats,
                cards: this.state.cards,
                floorEffects: this.state.floorEffects,
                paintBucketBoost: this.state.paintBucketBoost
            }
        );
    },

    /**
     * Update all displays
     */
    updateDisplay() {
        const hasPaintBucketBoost = this.state.selectedToon?.id === 'brusha'
            && this.state.equippedTrinkets.some(entry => (entry.trinket || entry).id === 'paint_bucket');
        if (!hasPaintBucketBoost) this.state.paintBucketBoost = false;
        document.getElementById('paint-bucket-container').hidden = !hasPaintBucketBoost;
        document.getElementById('paint-bucket-boost').checked = hasPaintBucketBoost && this.state.paintBucketBoost;
        const hasCoal = Boolean(this._findEquippedTrinketEntry('coal_trinket'));
        const hasIcing = this.state.selectedToon?.id === 'ginger' && Boolean(this._findEquippedTrinketEntry('peppermint_icing'));
        if (!hasCoal) this.state.nearbyTwisteds = 0;
        if (!hasIcing) this.state.missingTeamHearts = 0;
        document.getElementById('coal-context').hidden = !hasCoal;
        document.getElementById('icing-context').hidden = !hasIcing;
        document.getElementById('coal-nearby').value = String(this.state.nearbyTwisteds);
        document.getElementById('icing-missing').value = String(this.state.missingTeamHearts);
        const hasStarPillow = this.state.equippedTrinkets.some(entry => (entry.trinket || entry).id === 'star_pillow');
        if (!hasStarPillow) this.state.extractingFromMachine = false;
        document.getElementById('star-pillow-container').hidden = !hasStarPillow;
        document.getElementById('extracting-from-machine').checked = this.state.extractingFromMachine;
        let stats = this.getCalculatedStats();
        const invalidCost = stats?.final.invalidHeartCost;
        if (invalidCost) {
            for (const key of ['cutCorners', 'empty', 'lightFeet']) delete this.state.cards[key];
            stats = this.getCalculatedStats();
        }
        document.getElementById('lab-warning').textContent = invalidCost
            ? 'Heart costs cleared. Keep at least one maximum Heart.' : '';
        const advanced = document.getElementById('advanced-mode');
        advanced.classList.toggle('enabled', this.state.advancedMode);
        advanced.setAttribute('aria-pressed', String(this.state.advancedMode));
        UI.updateLabCards(this.state);
        UI.updateScenarioIcons(this.state);
        const hasWhisperingFlower = this.state.equippedTrinkets.some(entry => (entry.trinket || entry).id === 'whispering_flower');
        document.getElementById('held-items-container').hidden = !hasWhisperingFlower;
        const heldItemSelect = document.getElementById('held-item-count');
        const fourthSlot = heldItemSelect.querySelector('option[value="4"]');
        fourthSlot.hidden = this.state.selectedToon?.id !== 'bassie';
        fourthSlot.disabled = fourthSlot.hidden;
        heldItemSelect.value = String(this.state.heldItemCount);
        const hasMirror = this.state.equippedTrinkets.some(entry => (entry.trinket || entry).id === 'vanity_mirror');
        const hasAlarm = this.state.equippedTrinkets.some(entry => (entry.trinket || entry).id === 'alarm');
        const hasPullToy = this.state.equippedTrinkets.some(entry => (entry.trinket || entry).id === 'pull_toy');
        const panicStats = hasMirror || hasAlarm ? this.getCalculatedStats(true) : null;
        const openingStats = hasPullToy ? this.getCalculatedStats(false, true) : null;
        document.getElementById('alarm-stats-note').hidden = !hasAlarm;
        document.getElementById('alarm-twisted-note').hidden = !hasAlarm;
        document.getElementById('pull-toy-stats-note').hidden = !hasPullToy;
        document.getElementById('pull-toy-twisted-note').hidden = !hasPullToy;
        const immune = this.state.selectedToon?.ability?.targetStat === 'debuffImmunity';
        document.getElementById('crumby').disabled = immune;
        document.getElementById('crumby').checked = !immune && Boolean(this.state.debuffs.crumby);
        document.getElementById('debuff-immunity-note').hidden = !immune;
        document.getElementById('train-whistle-immunity-note').hidden = !this.state.equippedTrinkets.some(entry => (entry.trinket || entry).id === 'train_whistle');
        document.querySelectorAll('[data-debuff]').forEach(input => {
            input.disabled = immune || (input.dataset.debuff === 'tired' && this.state.selectedToon?.id === 'waxwell');
        });
        
        // Handle both old format (trinket) and new format ({trinket, count})
        const selectedTrinketIds = this.state.equippedTrinkets.map(t => 
            t.trinket ? t.trinket.id : t.id
        );
        let extraction = null;
        
        // Update item counters
        UI.updateItemCounters(this.state.activeItems);
        UI.updateShortcuts(selectedTrinketIds, this.state.activeItems);
        const shield = this.state.selectedConditionalStat?.requiresAbility;
        document.querySelectorAll('#conditional-stats input').forEach(input => {
            input.disabled = !!shield && !Calculator._isAbilityEnabled(this.state.selectedToon.ability);
        });
        const hasGumballs = this.state.activeItems.some(({ item }) => item.id === 'gumballs');
        document.getElementById('state-toggles').hidden = !hasStarPillow && !hasGumballs && !hasCoal && !hasIcing;
        document.getElementById('gumballs-outcome-container').hidden = !hasGumballs;
        document.querySelector('[data-item-id="gumballs"]')?.setAttribute('aria-pressed', String(hasGumballs));
        document.getElementById('gumballs-outcome').value = this.state.gumballsOutcome;
        
        // Update team toon selection display
        UI.updateTeamToonSelection(this.state.teamToons, this.state.selectedToon ? this.state.selectedToon.id : null);
        
        if (stats) {
            UI.updateTwistedGroup(stats.final, panicStats?.final, openingStats?.final, this.state.cards.suppression, hasAlarm, -this.state.cards.labChase || this.state.chasePercent);
            // Update stats table (pass the selected toon for star ratings and conditional stat set)
            UI.updateStatsDisplay(stats, this.state.selectedToon, this.state.selectedConditionalStat, this.state.advancedMode, panicStats?.final, openingStats?.final);
            console.log('🔍 TOON STATS - Extraction Speed:', stats.final.extractionSpeed);
            console.log('   Full stats object:', stats);
            
            // Update machine extraction with state-based cascading calculation
            // --- Inject Lucky Coin for machine stats ---
            let trinketsForCalc = [...this.state.equippedTrinkets.filter(t => t !== null)];
            const luckyCoinEntry = trinketsForCalc.find(t => (t.trinket ? t.trinket.id : t.id) === 'lucky_coin');
            if (luckyCoinEntry) {
                const baseLuckyCoin = DataLoader.getTrinket('lucky_coin');
                const luckyCoinForCalc = { ...baseLuckyCoin, effects: this.getLuckyCoinEffects() };
                trinketsForCalc = trinketsForCalc.map(t =>
                    (t.trinket ? t.trinket.id : t.id) === 'lucky_coin' ? luckyCoinForCalc : t
                );
            }
            
            // Pass the modified trinkets array to machine stats calculation
            extraction = this.calculateMachineStatsWithDebug({
                ...this.state,
                activeAbilities: [...this.state.activeAbilities, ...CustomContent.activeBuffs(this.state.customBuffIds)],
                equippedTrinkets: trinketsForCalc
            });
            UI.updateMachineExtraction(extraction);
            
            // Update twisted table with current sort
            let twisteds = [...DataLoader.getAllTwisteds()];
            
            // Apply current sort order
            if (this.state.sortBy === 'speed') {
                if (this.state.sortDirection === 'desc') {
                    twisteds.sort((a, b) => {
                        if (!!a.noChase !== !!b.noChase) return a.noChase ? 1 : -1;
                        const runDiff = b.speeds.normal.run - a.speeds.normal.run;
                        if (runDiff !== 0) return runDiff;
                        return b.speeds.normal.walk - a.speeds.normal.walk;
                    });
                } else {
                    twisteds.sort((a, b) => {
                        if (!!a.noChase !== !!b.noChase) return a.noChase ? 1 : -1;
                        const runDiff = a.speeds.normal.run - b.speeds.normal.run;
                        if (runDiff !== 0) return runDiff;
                        return a.speeds.normal.walk - b.speeds.normal.walk;
                    });
                }
            } else {
                if (this.state.sortDirection === 'desc') {
                    twisteds.sort((a, b) => b.name.localeCompare(a.name));
                } else {
                    twisteds.sort((a, b) => a.name.localeCompare(b.name));
                }
            }
            
            UI.updateTwistedTable(twisteds, stats.final.walkSpeed, stats.final.runSpeed, true, panicStats?.final, this.state.cards.suppression, openingStats?.final, -this.state.cards.labChase || this.state.chasePercent);
        }

        // Sync trinket UI selections after machine calculation so Stress Ball can show max stacks.
        UI.updateSelectedTrinketsInGrid(selectedTrinketIds, this.state.equippedTrinkets, extraction);
    },

    calculateMachineStatsWithDebug(machineState) {
        const debugLines = [];
        const originalConsole = {
            log: console.log,
            group: console.group,
            groupEnd: console.groupEnd
        };
        let indent = 0;

        const formatMessage = (args) => args.map(arg => {
            if (typeof arg === 'string') {
                return arg;
            }

            try {
                return JSON.stringify(arg, null, 2);
            } catch (error) {
                return String(arg);
            }
        }).join(' ');

        console.log = (...args) => {
            debugLines.push(`${'  '.repeat(indent)}${formatMessage(args)}`);
            originalConsole.log.apply(console, args);
        };

        console.group = (...args) => {
            debugLines.push(`${'  '.repeat(indent)}${formatMessage(args)}`);
            indent += 1;
            originalConsole.group.apply(console, args);
        };

        console.groupEnd = (...args) => {
            indent = Math.max(0, indent - 1);
            originalConsole.groupEnd.apply(console, args);
        };

        try {
            const result = Calculator.calculateMachineStatsFromState(machineState);
            this.lastMachineCalculationDebug = debugLines.join('\n');
            if (result) {
                result.debugLog = this.lastMachineCalculationDebug;
            }
            return result;
        } finally {
            console.log = originalConsole.log;
            console.group = originalConsole.group;
            console.groupEnd = originalConsole.groupEnd;
        }
    },

    // Show/hide Lucky Coin stat menu based on whether Lucky Coin trinket is equipped
    updateLuckyCoinMenuVisibility() {
        const luckyCoinSelected = this.state.equippedTrinkets.some(
            t => (t.trinket ? t.trinket.id : t.id) === 'lucky_coin'
        );
        
        const menuEl = document.getElementById('lucky-coin-container');
        if (menuEl) {
            menuEl.style.display = luckyCoinSelected ? 'block' : 'none';
        }
    }
};


// Initialize app when DOM is ready
// Expose App to window for ability checkbox event listeners
window.App = App;

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => App.init());
} else {
    App.init();
}
