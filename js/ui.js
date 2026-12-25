/**
 * ui.js
 * UI update and manipulation functions
 */

const UI = {
    updateShortcuts(trinkets, items) {
        const remote = trinkets.includes('vees_remote');
        const valve = items.some(({ item }) => item.id === 'valve');
        const eligible = document.getElementById('remote-eligible');
        if (!remote) eligible.checked = false;
        document.getElementById('toy-note').hidden = !trinkets.includes('toy_kit');
        document.getElementById('shortcut-note').hidden = !remote && !valve;
        document.getElementById('machine-shortcuts').hidden = !remote && !valve;
        document.getElementById('remote-effect').hidden = !remote;
        document.getElementById('remote-result').textContent = eligible.checked
            ? 'Eligible · instant progress on this machine.' : 'Inactive · both conditions must hold.';
        document.getElementById('valve-effect').hidden = !valve;
        document.querySelector('[data-item-id="valve"]')?.setAttribute('aria-pressed', String(valve));
    },

    adjustedChase(speed, percent) {
        if (!percent || !Number.isFinite(speed)) return speed;
        // Remove floating point noise at equality without rounding to display precision.
        return Number((speed * (100 + percent) / 100).toFixed(10));
    },

    updateTwistedGroup(normal, panic = normal, opening, suppression, alarm, percent = 0) {
        const options = document.getElementById('group-options');
        const roster = DataLoader.getAllTwisteds().filter(t => !t.noChase && t.speeds.normal.run > 0)
            .sort((a, b) => a.name.localeCompare(b.name));
        const chosen = new Set(Array.from(options.querySelectorAll(':checked'), input => input.value));
        const signature = JSON.stringify(roster.map(t => [t.id, t.name]));
        if (options.dataset.roster !== signature) {
            options.dataset.roster = signature;
            options.replaceChildren(...roster.map(t => {
                const label = document.createElement('label');
                const input = document.createElement('input');
                input.type = 'checkbox';
                input.value = t.id;
                input.checked = chosen.has(t.id);
                label.append(input, t.name.replace(/^Twisted /, ''));
                return label;
            }));
        }
        const group = roster.filter(t => chosen.has(t.id));
        const results = document.getElementById('group-results');
        document.getElementById('group-count').textContent = group.length + ' selected';
        results.textContent = group.length ? '' : 'Select Twisteds below to see when you need to run.';
        if (!group.length) return;

        const compare = (label, key, player) => {
            const speed = Math.max(...group.map(t => this.adjustedChase(t.speeds[key].run, percent)));
            const leaders = group.filter(t => this.adjustedChase(t.speeds[key].run, percent) === speed);
            const names = leaders.map(t => t.name.replace(/^Twisted /, '')).join(', ');
            const rating = Calculator.compareTwistedSpeed(player.walkSpeed, player.runSpeed, speed);
            const verdict = { green: 'Walk keeps pace', yellow: 'Run to stay ahead', red: 'Cannot outrun' }[rating];
            const line = document.createElement('p');
            const heading = document.createElement('strong');
            heading.textContent = label + ' · ' + verdict;
            line.append(heading, document.createElement('br'), names + ' at ' + Number(speed.toFixed(3)));
            results.append(line);
        };
        compare('Normal', 'normal', normal);
        if (opening) compare('Start 10s', 'normal', opening);
        const duration = alarm ? ' 10s' : '';
        if (!suppression) compare('Panic' + duration, 'panic', panic);
        compare('Suppressed Panic' + duration, 'panicSuppressed', panic);
    },

    populateLabCards(state, onChange) {
        const groups = document.getElementById('lab-groups');
        for (const [category, entries] of Object.entries(Calculator.labCards)) {
            const group = document.createElement('details');
            group.innerHTML = `<summary>${category}<span></span></summary>`;
            for (const [id, [name, description, , options, unit, scale = 1]] of Object.entries(entries)) {
                const label = document.createElement('label');
                label.innerHTML = `<span><strong>${name}</strong>${description}</span>`;
                const field = document.createElement(options ? 'select' : 'input');
                field.id = 'lab-' + id;
                field.dataset.lab = id;
                field.setAttribute('aria-label', name);
                if (options) {
                    field.add(new Option('Off', '0'));
                    const values = typeof options === 'number'
                        ? Array.from({ length: options }, (_, i) => [i + 1, `${(i + 1) * scale} ${unit}`])
                        : Object.entries(options);
                    for (const [value, title] of values) field.add(new Option(title, value));
                } else field.type = 'checkbox';
                field.addEventListener('change', () => {
                    state.cards[id] = options ? Number(field.value) : field.checked;
                    onChange();
                });
                label.append(field);
                group.append(label);
            }
            groups.append(group);
        }
        document.getElementById('lab-clear').addEventListener('click', () => {
            groups.querySelectorAll('[data-lab]').forEach(field => { delete state.cards[field.dataset.lab]; });
            onChange();
        });
    },

    updateLabCards({ cards }) {
        let total = 0;
        document.querySelectorAll('#lab-groups details').forEach(group => {
            let count = 0;
            group.querySelectorAll('[data-lab]').forEach(field => {
                const value = cards[field.dataset.lab];
                if (value) count++;
                if (field.type === 'checkbox') field.checked = !!value;
                else field.value = String(value || 0);
                field.disabled = cards.timesUp;
            });
            group.querySelector('summary span').textContent = count ? ` · ${count} active` : '';
            total += count;
        });
        document.querySelector('.stats-display-compact').classList.toggle('lab-active', total > 0);
        document.querySelector('[data-card="timesUp"]').disabled = total > 0;
        document.getElementById('lab-clear').disabled = !total;
        document.getElementById('lab-summary').textContent = cards.timesUp
            ? 'Turn off TIME’S UP to use Lab cards.'
            : `${total} active · Lab cards and TIME’S UP are separate modes.`;
        const percent = document.getElementById('chase-percent');
        const direction = document.getElementById('chase-direction');
        const help = document.getElementById('chase-help');
        if (cards.labChase) {
            if (!percent.disabled) this.manualChase = [percent.value, direction.value, help.textContent];
            percent.value = cards.labChase;
            direction.value = 'slower';
            help.textContent = 'Lab chase card active. Clear it in Cards & Debuffs to edit.';
        } else if (percent.disabled && this.manualChase) {
            [percent.value, direction.value, help.textContent] = this.manualChase;
        }
        percent.disabled = direction.disabled = document.getElementById('reset-chase').disabled = !!cards.labChase;
    },

    populateScenarioIcons(state, onChange) {
        const debuffs = [
            ['slow', 'Slow', '↘', 'Movement speed', [15, 25, 50]],
            ['confused', 'Confused', '?', 'Extraction speed', [25, 50, 75]],
            ['tired', 'Tired', 'Zz', 'Stamina regeneration', [25, 50, 75]],
            ['illness', 'Illness', '✚', 'Skill check size', [15, 25, 50]]
        ];
        const grid = document.getElementById('debuff-icons');
        grid.replaceChildren();
        debuffs.forEach(([id, name, symbol, stat, levels]) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = `scenario-icon debuff-${id}`;
            button.dataset.debuff = id;
            button.title = `${name}: ${stat} -${levels.join('/-')}%. Left click or + to increase; right click or - to decrease (0–3).`;
            button.dataset.defaultTitle = button.title;
            button.innerHTML = `<span class="scenario-symbol" aria-hidden="true">${symbol}</span><span>${name}</span><span class="scenario-count">0</span>`;
            const change = delta => {
                if (button.disabled) return;
                state.debuffs[id] = Math.max(0, Math.min(3, state.debuffs[id] + delta));
                onChange();
            };
            button.addEventListener('click', () => change(1));
            button.addEventListener('contextmenu', event => { event.preventDefault(); change(-1); });
            button.addEventListener('keydown', event => {
                if (['-', 'ArrowDown', '+', 'ArrowUp'].includes(event.key)) {
                    event.preventDefault(); change(['-', 'ArrowDown'].includes(event.key) ? -1 : 1);
                }
            });
            grid.appendChild(button);
        });
        const cards = document.getElementById('card-icons');
        cards.replaceChildren();
        [['techSavvy', 'Tech Savvy', 'Machines require 5 fewer units'], ['wellPaced', 'Well-Paced', '+10 maximum stamina'], ['endurance', 'Endurance', '+10 maximum stamina'], ['timesUp', "TIME’S UP", '+50 maximum stamina after completing Dyle’s floor (select only after earning the reward)'], ['suppression', 'Suppression', 'Use the reduced Panic speed for Twisted comparisons']].forEach(([id, name, effect]) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'scenario-icon card-icon';
            button.dataset.card = id;
            button.title = `${name}: ${effect}. Click to select or remove.`;
            button.innerHTML = `<span class="card-art card-art-${id}" role="img" aria-label="${name} card artwork"></span><span>${name}</span>`;
            button.addEventListener('click', () => { state.cards[id] = !state.cards[id]; onChange(); });
            cards.appendChild(button);
        });
    },

    updateScenarioIcons(state) {
        document.querySelectorAll('[data-debuff]').forEach(button => {
            const intrinsicTired = state.selectedToon?.id === 'waxwell' && button.dataset.debuff === 'tired';
            const level = intrinsicTired ? (Calculator._isAbilityEnabled(state.selectedToon.ability) ? 0 : 2) : state.debuffs[button.dataset.debuff];
            button.title = intrinsicTired ? 'Waxwell’s intrinsic Tired II is controlled by Ignite. Additional Tired sources are not modeled.' : button.dataset.defaultTitle;
            button.classList.toggle('selected', level > 0);
            button.setAttribute('aria-label', `${button.dataset.debuff}: ${level === 0 ? 'off' : 'level ' + level}. ${intrinsicTired ? 'Controlled by Ignite.' : 'Increase with left click, decrease with right click.'}`);
            button.querySelector('.scenario-count').textContent = ['0', 'I', 'II', 'III'][level];
        });
        document.querySelectorAll('[data-card]').forEach(button => {
            const selected = !!state.cards[button.dataset.card];
            button.classList.toggle('selected', selected);
            button.setAttribute('aria-pressed', String(selected));
        });
    },

    baseStatEditor(key, value, name) {
        const limits = {
            walkSpeed: [0.01, 10000], runSpeed: [0.01, 10000], stealth: [-10000, 10000],
            extractionSpeed: [0.01, 10000], stamina: [1, 10000], skillCheckAmount: [0, 10000],
            skillCheckChance: [0, 100], hearts: [1, 99], skillCheckSize: [1, 10000], staminaRegen: [0.01, 10000]
        };
        const [min, max] = limits[key];
        const display = Number((value * (key === 'skillCheckChance' ? 100 : 1)).toFixed(4));
        return `<input class="inline-base-stat" type="number" data-custom-stat="${key}" value="${display}" min="${min}" max="${max}" step="${key === 'hearts' ? 1 : 'any'}" aria-label="${name} base${key === 'skillCheckChance' ? ' percent' : ''}" title="Edit the base value; clear to restore normal">`;
    },
    /**
     * Populate toon grid with clickable images (sorted alphabetically)
     */
    populateToonGrid(toons) {
        const grid = document.getElementById('toon-grid');
        if (!grid) {
            console.error('Toon grid container not found!');
            return;
        }
        
        grid.innerHTML = '';
        
        // Sort toons alphabetically by name
        const sortedToons = [...toons].sort((a, b) => a.name.localeCompare(b.name));
        
        sortedToons.forEach(toon => {
            const toonItem = document.createElement('div');
            toonItem.className = 'toon-grid-item';
            toonItem.dataset.toonId = toon.id;
            toonItem.title = toon.name + (toon.developerOnly ? ' — Developer only' : '');
            toonItem.classList.toggle('developer-only', !!toon.developerOnly);
            
            const imagePath = `assets/images/toons/${toon.image_name || toon.id + '.png'}`;
            
            // Create image/placeholder container
            const imgContainer = document.createElement('div');
            imgContainer.className = 'toon-grid-image';
            imgContainer.textContent = toon.name.charAt(0).toUpperCase();
            
            // Counter overlay (initially hidden)
            const counterOverlay = document.createElement('div');
            counterOverlay.className = 'toon-counter-overlay';
            counterOverlay.textContent = '';
            counterOverlay.style.display = 'none';
            
            // Try to load actual image
            const img = new Image();
            img.onload = function() {
                imgContainer.style.backgroundImage = `url(${imagePath})`;
                imgContainer.textContent = '';
                imgContainer.style.backgroundSize = 'cover';
                imgContainer.style.backgroundPosition = 'center';
            };
            img.onerror = function() {
                console.warn(`Failed to load toon image: ${imagePath}`);
            };
            if (!toon.custom) img.src = imagePath;
            
            toonItem.appendChild(imgContainer);
            toonItem.appendChild(counterOverlay);
            grid.appendChild(toonItem);
        });
        
        // Add "Filter Toons" button
        const filterBtn = document.createElement('div');
        filterBtn.className = 'toon-grid-item filter-toons-btn';
        filterBtn.title = 'Filter Toons by Star Ratings';

        const filterBtnImage = document.createElement('div');
        filterBtnImage.className = 'toon-grid-image';
        filterBtnImage.textContent = 'Filter Toons';

        filterBtn.appendChild(filterBtnImage);
        grid.appendChild(filterBtn);

        // Add "Clear Team" button at the end
        const clearBtn = document.createElement('div');
        clearBtn.className = 'toon-grid-item clear-team-btn';
        clearBtn.title = 'Clear Team Selection';

        const clearBtnImage = document.createElement('div');
        clearBtnImage.className = 'toon-grid-image';
        clearBtnImage.textContent = 'Clear Team';

        clearBtn.appendChild(clearBtnImage);
        grid.appendChild(clearBtn);
        
        console.log(`Populated toon grid with ${sortedToons.length} toons`);
    },
    
    /**
     * Populate toon dropdown with all available toons (legacy - kept for team dropdowns)
     */
    populateToonDropdown(toons) {
        const select = document.getElementById('toon-select');
        if (!select) return; // May not exist if using grid instead
        
        select.innerHTML = '<option value="">-- Choose a Toon --</option>';
        
        toons.forEach(toon => {
            const option = document.createElement('option');
            option.value = toon.id;
            option.textContent = toon.name;
            select.appendChild(option);
        });
    },

    /**
     * Populate trinket grid with clickable images (similar to toon grid)
     */
    populateTrinketList(trinkets) {
        const container = document.getElementById('trinket-list');
        if (!container) {
            console.error('Trinket list container not found!');
            return;
        }
        
        container.innerHTML = '';
        console.log(`Populating ${trinkets.length} trinkets`);
        
        // Sort trinkets alphabetically by name
        const sortedTrinkets = [...trinkets].sort((a, b) => a.name.localeCompare(b.name));
        
        sortedTrinkets.forEach(trinket => {
            const trinketItem = document.createElement('div');
            trinketItem.className = 'trinket-grid-item';
            trinketItem.dataset.trinketId = trinket.id;
            // Use filterCategory/filterCategories from the data
            const filterCategories = trinket.filterCategories
                || (trinket.filterCategory ? [trinket.filterCategory] : [trinket.category || 'other']);
            trinketItem.dataset.category = filterCategories.join(' ');
            
            const conditional = trinket.conditional ? ' [Cond]' : '';
            // Use the effect text directly from the data
            const effectText = trinket.effect || '';
            const tooltipText = `${trinket.name}${conditional}\n${effectText}`;
            trinketItem.title = tooltipText;
            
            // Use the image filename from the data
            const imagePath = `assets/images/trinkets/${trinket.image}`;
            
            // Image/Placeholder container
            const imgContainer = document.createElement('div');
            imgContainer.className = 'trinket-grid-image';
            imgContainer.textContent = trinket.name.charAt(0).toUpperCase();
            
            // Try to load actual image
            const img = new Image();
            img.onload = function() {
                imgContainer.style.backgroundImage = `url(${imagePath})`;
                imgContainer.textContent = '';
                imgContainer.style.backgroundSize = 'cover';
                imgContainer.style.backgroundPosition = 'center';
            };
            img.onerror = function() {
                console.warn(`Failed to load image: ${imagePath}`);
            };
            if (trinket.image) img.src = imagePath;
            
            trinketItem.appendChild(imgContainer);
            container.appendChild(trinketItem);
        });
        
        console.log('Trinkets populated successfully');
    },
    
    /**
     * Update selected trinkets in grid (add/remove selected class and show counts)
     */
    updateSelectedTrinketsInGrid(selectedTrinketIds, equippedTrinkets, machineExtractionResult = null) {
        const grid = document.getElementById('trinket-list');
        if (!grid) return;
        
        // Remove selected class and count badges from all items
        grid.querySelectorAll('.trinket-grid-item').forEach(item => {
            item.classList.remove('selected');
            const existingBadge = item.querySelector('.count-badge');
            if (existingBadge) {
                existingBadge.remove();
            }
        });
        
        // Add selected class and count badges to equipped trinkets
        equippedTrinkets.forEach(entry => {
            const trinket = entry.trinket || entry;
            const count = entry.count || 0;
            const trinketId = trinket.id;
            
            const selectedItem = grid.querySelector(`[data-trinket-id="${trinketId}"]`);
            if (selectedItem) {
                selectedItem.classList.add('selected');

                if (trinketId === 'stress_ball') {
                    const badge = document.createElement('div');
                    badge.className = 'count-badge stress-ball-stack-badge';

                    const label = document.createElement('span');
                    label.className = 'stress-ball-stack-label';
                    label.textContent = 'STACKS';

                    const value = document.createElement('span');
                    value.className = 'stress-ball-stack-value';
                    value.textContent = machineExtractionResult?.maxStressBallStacks === null
                        ? '—'
                        : `x${machineExtractionResult?.maxStressBallStacks ?? 0}`;

                    badge.appendChild(label);
                    badge.appendChild(value);
                    selectedItem.appendChild(badge);
                    return;
                }
                
                // Add count badge for stackable trinkets with count > 0
                if (trinket.stackable && count > 0) {
                    const badge = document.createElement('div');
                    badge.className = 'count-badge';
                    badge.textContent = `x${count}`;
                    selectedItem.appendChild(badge);
                }
            }
        });
    },
    
    /**
     * Get trinket category for filtering (legacy - now stored in data)
     */
    _getTrinketCategory(trinket) {
        return trinket.filterCategories || trinket.filterCategory || trinket.category || 'other';
    },
    
    /**
     * Format trinket effect for display (legacy - now stored in data)
     */
    _formatTrinketEffect(trinket) {
        return trinket.effect || '';
    },

    /**
     * Populate team member dropdowns
     */
    populateTeamDropdowns(toons) {
        for (let i = 1; i <= 7; i++) {
            const select = document.getElementById(`team-${i}`);
            if (!select) continue;
            
            select.innerHTML = '<option value="">-- Empty --</option>';
            
            toons.forEach(toon => {
                const option = document.createElement('option');
                option.value = toon.id;
                option.textContent = toon.name;
                select.appendChild(option);
            });
        }
    },

    /**
     * Update team abilities section based on selected team members
     */
    updateTeamAbilities(teamMembers, activeAbilities = []) {
        const container = document.getElementById('team-abilities');
        const emptyMessage = container.querySelector('.empty-message');
        
        // Collect all abilities with teamEffect (one entry per team member)
        const teamAbilities = [];
        teamMembers.forEach((toon, index) => {
            if (!toon) return;
            
            // Check both ability and ability2 for team effects
            [toon.ability, toon.ability2].forEach(ability => {
                if (ability && ability.teamEffect) {
                    // Represent one received Nap Time pulse even when several Astros are on the team.
                    if (ability.id === 'astro_nap_time' && teamAbilities.some(item => item.ability.id === ability.id)) return;
                    teamAbilities.push({
                        ability: ability,
                        toonName: toon.name,
                        uniqueId: `${ability.id}_${index}` // Unique ID for this specific instance
                    });
                }
            });
        });

        // Build set of active ability unique IDs for quick lookup
        const activeAbilityIds = new Set();
        teamAbilities.forEach((item, index) => {
            // Check if this ability instance should be checked based on activeAbilities count
            const abilityInstancesInActive = activeAbilities.filter(a => a.id === item.ability.id).length;
            const abilityInstancesBeforeThis = teamAbilities.slice(0, index).filter(t => t.ability.id === item.ability.id).length;
            if (abilityInstancesBeforeThis < abilityInstancesInActive) {
                activeAbilityIds.add(item.uniqueId);
            }
        });

        // Clear existing checkboxes
        container.querySelectorAll('.ability-checkbox').forEach(el => el.remove());

        // Add abilities
        if (teamAbilities.length > 0) {
            emptyMessage.style.display = 'none';
            
            teamAbilities.forEach(({ ability, toonName, uniqueId }) => {
                const label = document.createElement('label');
                label.className = 'ability-checkbox';
                if (ability.id === 'brusha_artistic_inspiration') {
                    label.title = 'Checked means extracting from a painted Machine. Multiple Brushas represent the same Machine buff once; Treadmill Machines are excluded.';
                }
                
                let effectText = this._formatTeamAbilityEffect(ability);
                if (ability.id === 'astro_nap_time') {
                    effectText += ' · 10s';
                }
                const isChecked = activeAbilityIds.has(uniqueId) ? 'checked' : '';
                
                label.innerHTML = `
                    <input type="checkbox" value="${ability.id}" data-unique-id="${uniqueId}" ${isChecked}>
                    <span class="ability-name">${ability.name}</span>
                    <span class="ability-effect">${effectText}</span>
                `;
                
                container.appendChild(label);
            });
        } else {
            emptyMessage.style.display = 'block';
        }
    },

    /**
     * Format ability effect for display
     */
    _formatAbilityEffect(ability) {
        const percent = Math.round(ability.value * 100);
        const stat = this._formatStatName(ability.targetStat);
        return `+${percent}% ${stat}`;
    },

    /**
     * Format team ability effect for display
     */
    _formatTeamAbilityEffect(ability) {
        if (!ability.teamEffect) {
            return '';
        }
        
        if (ability.teamEffect.guardedHearts === 1) return '+1 temporary Heart (once)';
        // Build effect description from teamEffect properties
        const effects = [];
        
        if (ability.teamEffect.movementSpeed !== undefined) {
            const percent = Math.round(ability.teamEffect.movementSpeed * 100);
            effects.push(`+${percent}% Movement Speed`);
        }
        
        if (ability.teamEffect.extractionSpeed !== undefined) {
            const percent = Math.round(ability.teamEffect.extractionSpeed * 100);
            effects.push(`+${percent}% Extraction Speed`);
        }
        
        if (ability.teamEffect.staminaRegen !== undefined) {
            const percent = Math.round(ability.teamEffect.staminaRegen * 100);
            effects.push(`+${percent}% Stamina Regen`);
        }
        
        if (ability.teamEffect.skillCheckSize !== undefined) {
            const percent = Math.round(ability.teamEffect.skillCheckSize * 100);
            effects.push(`+${percent}% Skill Check Size`);
        }
        
        if (ability.teamEffect.skillCheckChance !== undefined) {
            const appType = ability.teamEffect.skillCheckChanceApplicationType || ability.teamEffect.applicationType || 'multiplicative';
            const percent = Math.round(ability.teamEffect.skillCheckChance * 100);
            if (appType === 'additive') {
                effects.push(`+${percent}% Skill Check Chance (flat)`);
            } else {
                effects.push(`+${percent}% Skill Check Chance`);
            }
        }
        
        return effects.join(', ') || 'Team Buff';
    },

    /**
     * Format stat name for display
     */
    _formatStatName(statName) {
        const names = {
            'movementSpeed': 'Movement Speed',
            'stealth': 'Stealth',
            'stealthRating': 'Stealth',
            'extractionSpeed': 'Extraction Speed',
            'stamina': 'Stamina',
            'skillCheckAmount': 'Skill Check Bonus'
        };
        return names[statName] || statName;
    },

    /**
     * Populate items list as a grid of clickable images
     */
    populateItemsList(items) {
        const container = document.getElementById('active-items');
        if (!container) {
            console.error('Items list container not found!');
            return;
        }
        
        // Filter out items that don't affect stats (hidden from UI)
        // Check both the explicit hidden property and the hardcoded list for backward compatibility
        const hiddenItemNames = [
            'Bandage', 'Basket', 'Bottle o\' Pop', 'Health Kit',
            'Ichor', 'Jawbreaker', 'Ornament', 'Pumpkin',
            'Smoke Bomb', 'Tapes'
        ];
        
        const displayableItems = items.filter(item => 
            !item.hidden && !hiddenItemNames.includes(item.name)
        );
        
        container.innerHTML = '';
        console.log(`Populating ${displayableItems.length} items (${items.length - displayableItems.length} hidden)`);
        
        // Sort items alphabetically by name
        const sortedItems = [...displayableItems].sort((a, b) => a.name.localeCompare(b.name));
        
        sortedItems.forEach(item => {
            // Use image_name from data, fall back to id.png
            const imageFileName = item.image_name || `${item.id}.png`;
            const imagePath = `assets/images/items/${imageFileName}`;
            
            const singleUse = ['gumballs', 'valve'].includes(item.id);
            const itemDiv = document.createElement(singleUse ? 'button' : 'div');
            if (singleUse) {
                itemDiv.type = 'button';
                itemDiv.setAttribute('aria-label', item.name);
                itemDiv.setAttribute('aria-pressed', 'false');
                itemDiv.setAttribute('aria-controls', item.id === 'valve' ? 'valve-effect' : 'gumballs-outcome-container');
            }
            itemDiv.className = 'item-grid-item';
            itemDiv.dataset.itemId = item.id;
            itemDiv.title = `${item.name}\n${item.effect || ''}`;
            
            // Image/Placeholder container
            const imgContainer = document.createElement(singleUse ? 'span' : 'div');
            imgContainer.className = 'item-grid-image';
            imgContainer.textContent = item.name.charAt(0).toUpperCase();
            
            // Counter overlay (initially hidden)
            const counterOverlay = document.createElement(singleUse ? 'span' : 'div');
            counterOverlay.className = 'item-counter-overlay';
            counterOverlay.textContent = '';
            counterOverlay.style.display = 'none';
            
            // Try to load actual image
            const img = new Image();
            img.onload = function() {
                imgContainer.style.backgroundImage = `url(${imagePath})`;
                imgContainer.textContent = '';
                imgContainer.style.backgroundSize = 'cover';
                imgContainer.style.backgroundPosition = 'center';
            };
            img.onerror = function() {
                console.warn(`Failed to load item image: ${imagePath}`);
            };
            img.src = imagePath;
            
            itemDiv.appendChild(imgContainer);
            itemDiv.appendChild(counterOverlay);
            container.appendChild(itemDiv);
        });
        
        console.log('Items populated successfully');
    },

    /**
     * Update item counter overlays based on active items state
     */
    updateItemCounters(activeItems) {
        // Reset all items first
        document.querySelectorAll('.item-grid-item').forEach(item => {
            item.classList.remove('selected');
            const overlay = item.querySelector('.item-counter-overlay');
            if (overlay) {
                overlay.textContent = '';
                overlay.style.display = 'none';
            }
        });
        
        // Update active items
        activeItems.forEach(({ item, count }) => {
            const itemEl = document.querySelector(`[data-item-id="${item.id}"]`);
            if (itemEl && count > 0) {
                itemEl.classList.add('selected');
                const overlay = itemEl.querySelector('.item-counter-overlay');
                if (overlay) {
                    overlay.textContent = `x${count}`;
                    overlay.style.display = 'flex';
                }
            }
        });
    },

    /**
     * Format item effect for display
     */
    _formatItemEffect(effect) {
        const percent = Math.round(effect.value * 100);
        const stat = this._formatStatName(effect.targetStat);
        return `+${percent}% ${stat}`;
    },

    /**
     * Convert a base stat value back to its displayed star rating.
     */
    _getStarRatingForBaseValue(statKey, value, fallbackStarCount) {
        const mapping = DataLoader.data.statMappings?.[statKey];
        if (!mapping || value === undefined || Number.isNaN(value)) {
            return fallbackStarCount;
        }

        return Object.entries(mapping).reduce((bestRating, [rating, statValue]) => {
            return value >= statValue ? Math.max(bestRating, parseInt(rating, 10)) : bestRating;
        }, 1);
    },

    /**
     * Update stats display
     */
    updateStatsDisplay(statsResult, toon = null, conditionalStatSet = null, advancedMode = false, panicStats = null, openingStats = null) {
        if (!statsResult) return;

        const tbody = document.querySelector('.stats-table tbody');
        
        // Get hearts for the Health row
        let heartsHTML = '';
        if (toon && toon.baseStats && toon.baseStats.hearts) {
            const hearts = statsResult.final.hearts;
            heartsHTML = hearts > 4 ? `♥ × ${hearts}` : '♥'.repeat(hearts);
            if (statsResult.final.guardedHearts) {
                heartsHTML += ' + <span class="guarded-heart" role="img" aria-label="One temporary Guarded Heart" title="Guarded for one attack. Clear the guard after use. Multiple guards do not stack.">♥</span>';
            }
        }
        
        const stats = [
            { name: 'Health', key: 'health', isHealthRow: true, heartsHTML: heartsHTML, group: 'health' },
            { name: 'Skill Check Size', key: 'skillCheckSize', derivedStat: true, starKey: 'skillCheckAmount', group: 'skill-check' },
            { name: 'Skill Check Amount', key: 'skillCheckAmount', group: 'skill-check' },
            { name: 'Skill Check Chance', key: 'skillCheckChance', isPercentage: true, group: 'skill-check' },
            { name: 'Walk Speed', key: 'walkSpeed', group: 'movement' },
            { name: 'Run Speed', key: 'runSpeed', group: 'movement' },
            { name: 'Stamina', key: 'stamina', group: 'stamina' },
            { name: 'Stamina Regeneration', key: 'staminaRegen', baseValue: 2.4, group: 'stamina', suffix: '/s' },
            { name: 'Stealth', key: 'stealth', group: 'stealth' },
            { name: 'Extraction Speed', key: 'extractionSpeed', group: 'extraction' }
        ];

        tbody.innerHTML = stats.map(stat => {
            // Special handling for Health row
            if (stat.isHealthRow) {
                return `
                    <tr class="stat-group-${stat.group}">
                        <td class="stat-name">${stat.name}</td>
                        <td class="stat-stars stat-hearts">${stat.heartsHTML}</td>
                        <td class="stat-base">${advancedMode ? this.baseStatEditor('hearts', statsResult.originalBase.hearts, 'Health') : '-'}</td>
                        <td class="stat-modifier">-</td>
                        <td class="stat-final">-</td>
                    </tr>
                    ${statsResult.final.labHearts ? `<tr><td colspan="5">Temporary Lab Hearts: ${statsResult.final.labHearts}</td></tr>` : ''}
                `;
            }
            
            let base, final, percent;
            
            // Handle stats with a fixed base value (like Stamina Regeneration)
            if (stat.baseValue !== undefined) {
                base = statsResult.customOverrides?.[stat.key] ?? stat.baseValue;
                // Check if there's a calculated final value, otherwise use base
                final = statsResult.final[stat.key] !== undefined ? statsResult.final[stat.key] : base;
                percent = statsResult.percentages && statsResult.percentages[stat.key] !== undefined ? statsResult.percentages[stat.key] : 0;
            }
            // Handle derived stats (like Skill Check Size) - now can be modified!
            else if (stat.derivedStat && toon && toon.starRatings && stat.starKey) {
                const starRating = toon.starRatings[stat.starKey];
                // Use the base value from the calculator if available (includes base stat increases)
                if (statsResult.derivedStatBases && statsResult.derivedStatBases[stat.key] !== undefined) {
                    base = statsResult.derivedStatBases[stat.key];
                } else {
                    // Fallback: calculate from data loader
                    base = DataLoader.getStatValue(stat.key, starRating);
                }
                // Check if we have calculated values for this derived stat
                if (statsResult.final[stat.key] !== undefined) {
                    final = statsResult.final[stat.key];
                    percent = statsResult.percentages[stat.key] || 0;
                } else {
                    // Fallback: no modifiers
                    final = base;
                    percent = 0;
                }
            } else {
                base = statsResult.base[stat.key];
                final = statsResult.final[stat.key];
                percent = statsResult.percentages[stat.key] || 0;
            }
            
            // For MOD column color, we should compare against the original base (before base stat increases)
            let originalBase = base;  // Default fallback
            
            // For normal stats, use originalBase from stats result
            if (statsResult.originalBase && statsResult.originalBase[stat.key] !== undefined) {
                originalBase = statsResult.originalBase[stat.key];
            }
            // For derived stats, check if we have tracked the original base value
            else if (statsResult.derivedStatBases) {
                const originalKey = stat.key + '_original';
                if (statsResult.derivedStatBases[originalKey] !== undefined) {
                    originalBase = statsResult.derivedStatBases[originalKey];
                }
            }
            
            let modifierDisplay = percent === 0 ? '-' : (percent > 0 ? `+${percent}%` : `${percent}%`);
            let modifierClass = percent > 0 ? 'positive' : (percent < 0 ? 'negative' : '');
            if (stat.key === 'skillCheckChance') {
                // Express the change from the displayed BASE as percentage points.
                const displayedBase = advancedMode ? originalBase : base;
                const change = Number(((final - displayedBase) * 100).toFixed(2));
                modifierDisplay = change === 0 ? '-' : `${change > 0 ? '+' : ''}${change}%`;
                modifierClass = change > 0 ? 'positive' : (change < 0 ? 'negative' : '');
            } else if (stat.key === 'stealth' && base < 0 && percent !== 0) {
                // A positive factor can lower negative Stealth; color the resulting direction.
                modifierClass = final > base ? 'positive' : (final < base ? 'negative' : '');
            }
            
            // Determine color for BASE column based on whether base changed from original
            const baseClass = base > originalBase ? 'positive' : (base < originalBase ? 'negative' : '');
            
            // Get star rating if toon is provided
            let stars = '';
            if (toon && toon.starRatings) {
                const starKey = stat.starKey || stat.key;
                if (toon.starRatings[starKey] !== undefined) {
                    let starCount = toon.starRatings[starKey];
                    
                    // Check if the base value changed (from conditionalStats or base stat overrides)
                    const toonOriginalBase = toon.baseStats[stat.key];
                    const currentBase = base;
                    
                    if (currentBase !== undefined && currentBase !== toonOriginalBase) {
                        // Recalculate stars based on the new base value
                        if (stat.key === 'stamina') {
                            if (currentBase >= 200) starCount = 5;
                            else if (currentBase >= 175) starCount = 4;
                            else if (currentBase >= 150) starCount = 3;
                            else if (currentBase >= 125) starCount = 2;
                            else starCount = 1;
                        }
                        // For walkSpeed and runSpeed
                        else if (stat.key === 'walkSpeed' || stat.key === 'runSpeed') {
                            starCount = this._getStarRatingForBaseValue(stat.key, currentBase, starCount);
                        }
                        // For extractionSpeed
                        else if (stat.key === 'extractionSpeed') {
                            if (currentBase >= 1.5) starCount = 5;
                            else if (currentBase >= 1.2) starCount = 4;
                            else if (currentBase >= 1.0) starCount = 3;
                            else if (currentBase >= 0.85) starCount = 2;
                            else starCount = 1;
                        }
                    }
                    
                    stars = '★'.repeat(starCount);
                }
            }
            
            if (statsResult.customOverrides?.[stat.key] !== undefined) stars = 'Custom';

            // Format values for percentage stats
            const suffix = stat.suffix || '';
            const decimals = stat.key === 'extractionSpeed' ? 2 : 1;
            const formatValue = value => {
                if (['walkSpeed', 'runSpeed', 'stealth'].includes(stat.key)) {
                    const hundredths = value.toFixed(2);
                    return hundredths.endsWith('0') ? value.toFixed(1) : hundredths;
                }
                return value.toFixed(decimals);
            };
            const formatChance = value => `${Number((value * 100).toFixed(2))}%`;
            const baseDisplay = stat.isPercentage ? formatChance(base) : `${formatValue(base)}${suffix}`;
            let finalDisplay = stat.isPercentage ? formatChance(final) : `${formatValue(final)}${suffix}`;
            if (panicStats && ['walkSpeed', 'runSpeed'].includes(stat.key)) {
                finalDisplay += ` <span class="panic-speed" title="Panic speed with selected trinkets">(${formatValue(panicStats[stat.key])})</span>`;
            }
            
            if (openingStats && ['walkSpeed', 'runSpeed'].includes(stat.key)) {
                finalDisplay += ` <span class="opening-speed" title="Pull Toy speed for the first 10 seconds of a floor">[${formatValue(openingStats[stat.key])}]</span>`;
            }

            return `
                <tr class="stat-group-${stat.group}">
                    <td class="stat-name">${stat.name}</td>
                    <td class="stat-stars">${stars}</td>
                    <td class="stat-base ${baseClass}">${advancedMode ? this.baseStatEditor(stat.key, originalBase, stat.name) : baseDisplay}</td>
                    <td class="stat-modifier ${modifierClass}">${modifierDisplay}</td>
                    <td class="stat-final">${finalDisplay}</td>
                </tr>
            `;
        }).join('');
    },

    /**
     * Update machine extraction display
     */
    updateMachineExtraction(extractionResult) {
        if (!extractionResult) return;

        const baseTimeEl = document.getElementById('default-base-time');
        const avgTimeEl = document.getElementById('default-average-time');
        const checksEl = document.getElementById('default-expected-checks');
        const forecastNotice = document.getElementById('machine-forecast-notice');
        if (forecastNotice) forecastNotice.hidden = !(extractionResult.default?.forecastUnavailable || extractionResult.firstMachine?.forecastUnavailable);
        const duration = value => Number.isFinite(value) ? `${value}s` : 'Unavailable';
        
        console.log('📦 updateMachineExtraction called with:', extractionResult);
        console.log('   hasWrench:', extractionResult.hasWrench);
        console.log('   firstMachine:', extractionResult.firstMachine);

        // Handle instant completion
        if (extractionResult.default && extractionResult.default.instant) {
            if (baseTimeEl) baseTimeEl.textContent = 'Instant';
            if (avgTimeEl) avgTimeEl.textContent = 'Instant';
            if (checksEl) checksEl.textContent = '—';
            return;
        }

        // Get stats
        const defaultStats = extractionResult.default;
        if (!defaultStats) return;

        if (checksEl) checksEl.textContent = defaultStats.expectedSkillChecks ?? '—';

        // If NO Wrench, simple display
        if (!extractionResult.hasWrench || !extractionResult.firstMachine) {
            if (baseTimeEl) baseTimeEl.textContent = duration(defaultStats.defaultTime);
            if (avgTimeEl) avgTimeEl.textContent = duration(defaultStats.averageTime);
            return;
        }

        // WITH Wrench - display dual stats
        const firstMachineStats = extractionResult.firstMachine;
        
        // Create cleaner HTML structure for dual display
        if (baseTimeEl) {
            baseTimeEl.innerHTML = '';
            
            const firstLine = document.createElement('div');
            firstLine.style.display = 'flex';
            firstLine.style.alignItems = 'center';
            firstLine.style.gap = '0.4rem';
            firstLine.style.marginBottom = '0.3rem';
            firstLine.textContent = duration(firstMachineStats.defaultTime);
            
            const firstLabel = document.createElement('span');
            firstLabel.className = 'stat-label-small';
            firstLabel.textContent = '1st';
            firstLabel.title = 'First machine only';
            firstLine.appendChild(firstLabel);
            
            baseTimeEl.appendChild(firstLine);
            
            const secondLine = document.createElement('div');
            secondLine.style.opacity = '0.6';
            secondLine.textContent = duration(defaultStats.defaultTime);
            baseTimeEl.appendChild(secondLine);
        }
        
        if (avgTimeEl) {
            avgTimeEl.innerHTML = '';
            
            const firstLine = document.createElement('div');
            firstLine.style.display = 'flex';
            firstLine.style.alignItems = 'center';
            firstLine.style.gap = '0.4rem';
            firstLine.style.marginBottom = '0.3rem';
            firstLine.textContent = duration(firstMachineStats.averageTime);
            
            const firstLabel = document.createElement('span');
            firstLabel.className = 'stat-label-small';
            firstLabel.textContent = '1st';
            firstLabel.title = 'First machine only';
            firstLine.appendChild(firstLabel);
            
            avgTimeEl.appendChild(firstLine);
            
            const secondLine = document.createElement('div');
            secondLine.style.opacity = '0.6';
            secondLine.textContent = duration(defaultStats.averageTime);
            avgTimeEl.appendChild(secondLine);
        }
    },

    /**
     * Update twisted comparison table with images
     */
    updateTwistedTable(twisteds, playerWalkSpeed, playerRunSpeed, preSorted = false, panicStats = null, suppression = false, openingStats = null, percent = 0) {
        const displaySpeed = value => percent ? String(Number(value.toFixed(3))) : value.toFixed(1);
        const scenarioSpeeds = speeds => percent ? Object.fromEntries(
            Object.entries(speeds).map(([key, profile]) => [key, {
                ...profile, run: this.adjustedChase(profile.run, percent)
            }])
        ) : speeds;
        const panicWalk = panicStats?.walkSpeed ?? playerWalkSpeed;
        const panicRun = panicStats?.runSpeed ?? playerRunSpeed;
        const tbody = document.querySelector('.twisted-table-compact tbody');
        if (!tbody) return;
        const headers = document.querySelectorAll('.twisted-table-compact thead th');
        headers[2].textContent = suppression ? 'Panic + Sup' : 'Panic';
        headers[3].hidden = suppression;
        headers[4].hidden = !openingStats;
        tbody.closest('table').style.setProperty('--chase-columns', headers.length - 1
            - Number(headers[3].hidden) - Number(headers[4].hidden));
        
        // Use provided array if already sorted, otherwise sort by Normal Run speed
        const sortedTwisteds = preSorted ? twisteds : [...twisteds].sort((a, b) => {
            // Primary sort: Normal Run speed (fastest first)
            if (!!a.noChase !== !!b.noChase) return a.noChase ? 1 : -1;
            const runDiff = b.speeds.normal.run - a.speeds.normal.run;
            if (runDiff !== 0) return runDiff;
            
            // Secondary sort: Normal Walk speed (fastest first) when run speeds are equal
            return b.speeds.normal.walk - a.speeds.normal.walk;
        });
        
        // Check if we can do a fast update (same twisteds in same order, just different colors)
        const existingRows = tbody.querySelectorAll('tr');
        let canFastUpdate = existingRows.length === sortedTwisteds.length
            && existingRows[0]?.querySelectorAll('.speed-value').length === (openingStats ? 4 : 3);
        
        // Also verify that the twisteds are in the same order
        if (canFastUpdate) {
            for (let i = 0; i < existingRows.length; i++) {
                const row = existingRows[i];
                const twisted = sortedTwisteds[i];
                const nameCell = row.querySelector('.twisted-name span');
                if (nameCell && nameCell.textContent !== twisted.name) {
                    canFastUpdate = false;
                    break;
                }
            }
        }
        
        if (canFastUpdate) {
            // Fast path: just update speed cell colors and values
            existingRows.forEach((row, index) => {
                const twisted = sortedTwisteds[index];
                const speeds = scenarioSpeeds(twisted.speeds);
                const speedProfileNote = twisted.notes || '';
                const stationary = twisted.noChase === true || Object.values(twisted.speeds).every(state => state.walk === 0 && state.run === 0);
                const panicSpeeds = suppression ? speeds.panicSuppressed : speeds.panic;
                
                // Calculate colors for each speed
                const colors = {
                    normalRun: Calculator.compareTwistedSpeed(playerWalkSpeed, playerRunSpeed, speeds.normal.run),
                    panicRun: Calculator.compareTwistedSpeed(panicWalk, panicRun, panicSpeeds.run),
                    panicSuppRun: Calculator.compareTwistedSpeed(panicWalk, panicRun, speeds.panicSuppressed.run)
                };
                
                // Update speed cells (skip first cell which is the name)
                const speedCells = row.querySelectorAll('.speed-value');
                const speedData = [
                    { value: speeds.normal.run, color: colors.normalRun },
                    { value: panicSpeeds.run, color: colors.panicRun },
                    { value: speeds.panicSuppressed.run, color: colors.panicSuppRun }
                ];
                if (openingStats) {
                    speedData.push({
                        value: speeds.normal.run,
                        color: Calculator.compareTwistedSpeed(openingStats.walkSpeed, openingStats.runSpeed, speeds.normal.run)
                    });
                }
                
                speedCells.forEach((cell, i) => {
                    const { value, color } = speedData[i];
                    cell.hidden = suppression && i === 2;
                    cell.textContent = stationary ? 'N/A' : displaySpeed(value);
                    const comparisonNote = i === 3
                        ? [speedProfileNote, 'Uses the Toon’s speed during the first 10 seconds of the floor.'].filter(Boolean).join(' ')
                        : speedProfileNote;
                    cell.title = stationary ? (twisted.noChase ? (twisted.noChaseTooltip || 'Avoids Toons; does not chase. Roaming speeds await source verification.') : 'Stationary; no chase speed.') : comparisonNote;
                    // Remove all color classes and add the new one
                    cell.className = stationary ? 'speed-value' : `speed-value ${color}`;
                });
            });
            return; // Early exit - we're done
        }
        
        // Slow path: rebuild the entire table
        tbody.innerHTML = '';
        
        sortedTwisteds.forEach(twisted => {
            const speeds = scenarioSpeeds(twisted.speeds);
            const speedProfileNote = twisted.notes || '';
            const stationary = twisted.noChase === true || Object.values(twisted.speeds).every(state => state.walk === 0 && state.run === 0);
            const panicSpeeds = suppression ? speeds.panicSuppressed : speeds.panic;
            const imagePath = `assets/images/${twisted.image}`;
            
            // Calculate colors for each speed
            const colors = {
                normalWalk: Calculator.compareTwistedSpeed(playerWalkSpeed, playerRunSpeed, speeds.normal.walk),
                normalRun: Calculator.compareTwistedSpeed(playerWalkSpeed, playerRunSpeed, speeds.normal.run),
                panicWalk: Calculator.compareTwistedSpeed(panicWalk, panicRun, panicSpeeds.walk),
                panicRun: Calculator.compareTwistedSpeed(panicWalk, panicRun, panicSpeeds.run),
                panicSuppWalk: Calculator.compareTwistedSpeed(panicWalk, panicRun, speeds.panicSuppressed.walk),
                panicSuppRun: Calculator.compareTwistedSpeed(panicWalk, panicRun, speeds.panicSuppressed.run)
            };
            
            const firstLetter = twisted.name.replace('Twisted ', '').charAt(0).toUpperCase();
            
            const row = document.createElement('tr');
            
            // Name cell with image
            const nameCell = document.createElement('td');
            nameCell.className = 'twisted-name';
            const nameDiv = document.createElement('div');
            nameDiv.className = 'twisted-name-cell';
            
            // Create placeholder image container
            const imgContainer = document.createElement('div');
            imgContainer.className = 'twisted-image';
            imgContainer.textContent = firstLetter;
            imgContainer.title = speedProfileNote ? `${twisted.name}: ${speedProfileNote}` : twisted.name;
            
            // Try to load actual image
            const img = new Image();
            img.onload = function() {
                imgContainer.style.backgroundImage = `url(${imagePath})`;
                imgContainer.textContent = '';
                imgContainer.style.backgroundSize = 'cover';
                imgContainer.style.backgroundPosition = 'center';
            };
            if (twisted.image) img.src = imagePath;
            
            const nameSpan = document.createElement('span');
            nameSpan.textContent = twisted.name;
            nameSpan.title = speedProfileNote;
            
            nameDiv.appendChild(imgContainer);
            nameDiv.appendChild(nameSpan);
            nameCell.appendChild(nameDiv);
            row.appendChild(nameCell);
            
            // Speed cells (Run speeds only)
            const speedValues = [
                { value: speeds.normal.run, color: colors.normalRun },
                { value: panicSpeeds.run, color: colors.panicRun },
                { value: speeds.panicSuppressed.run, color: colors.panicSuppRun }
            ];
            if (openingStats) {
                speedValues.push({
                    value: speeds.normal.run,
                    color: Calculator.compareTwistedSpeed(openingStats.walkSpeed, openingStats.runSpeed, speeds.normal.run)
                });
            }
            
            speedValues.forEach(({ value, color }, i) => {
                const td = document.createElement('td');
                td.hidden = suppression && i === 2;
                td.className = stationary ? 'speed-value' : `speed-value ${color}`;
                td.textContent = stationary ? 'N/A' : displaySpeed(value);
                const comparisonNote = i === 3
                    ? [speedProfileNote, 'Uses the Toon’s speed during the first 10 seconds of the floor.'].filter(Boolean).join(' ')
                    : speedProfileNote;
                td.title = stationary ? (twisted.noChase ? (twisted.noChaseTooltip || 'Avoids Toons; does not chase. Roaming speeds await source verification.') : 'Stationary; no chase speed.') : comparisonNote;
                row.appendChild(td);
            });
            
            tbody.appendChild(row);
        });
    },
    
    /**
     * Update selected toon in grid (add/remove selected class)
     */
    updateSelectedToonInGrid(toonId) {
        const grid = document.getElementById('toon-grid');
        if (!grid) return;
        
        // Remove selected class from all items
        grid.querySelectorAll('.toon-grid-item').forEach(item => {
            item.classList.remove('selected');
        });
        
        // Add selected class to the clicked item
        if (toonId) {
            const selectedItem = grid.querySelector(`[data-toon-id="${toonId}"]`);
            if (selectedItem) {
                selectedItem.classList.add('selected');
            }
            
            const toon = DataLoader.getToon(toonId);
            if (toon) {
                // Update abilities display
                this.updateAbilitiesDisplay(toon);
            }
        }
    },
    
    /**
     * Update team toon selection display (borders and counters)
     */
    updateTeamToonSelection(teamToons, selectedToonId) {
        const grid = document.getElementById('toon-grid');
        if (!grid) return;
        
        // Remove team selection classes from all items
        grid.querySelectorAll('.toon-grid-item').forEach(item => {
            item.classList.remove('team-selected', 'mixed-selected');
            const overlay = item.querySelector('.toon-counter-overlay');
            if (overlay) {
                overlay.textContent = '';
                overlay.style.display = 'none';
            }
        });
        
        // Add team selection classes and counters
        for (const [toonId, count] of Object.entries(teamToons)) {
            if (count === 0) continue;
            
            const toonItem = grid.querySelector(`[data-toon-id="${toonId}"]`);
            if (toonItem) {
                // Check if this is also the player's toon
                if (toonId === selectedToonId) {
                    toonItem.classList.add('mixed-selected');
                } else {
                    toonItem.classList.add('team-selected');
                }
                
                // Show counter
                const overlay = toonItem.querySelector('.toon-counter-overlay');
                if (overlay) {
                    overlay.textContent = `x${count}`;
                    overlay.style.display = 'flex';
                }
            }
        }
    },
    
    /**
     * Update selected toon image (legacy - for dropdown mode)
     */
    updateSelectedToonImage(toonId) {
        const wrapper = document.querySelector('.toon-selection-wrapper');
        if (!wrapper) return;
        
        const existingImg = document.getElementById('selected-toon-image');
        if (existingImg) {
            existingImg.remove();
        }
        
        if (toonId) {
            const toon = DataLoader.getToon(toonId);
            if (!toon) return;
            
            const imagePath = `assets/images/toons/${toon.image_name || toonId + '.png'}`;
            
            // Create image/placeholder container
            const imgContainer = document.createElement('div');
            imgContainer.id = 'selected-toon-image';
            imgContainer.className = 'selected-toon-image';
            imgContainer.classList.toggle('developer-only', !!toon.developerOnly);
            imgContainer.textContent = toon.name.charAt(0).toUpperCase();
            imgContainer.title = toon.name;
            
            // Try to load actual image
            const img = new Image();
            img.onload = function() {
                imgContainer.style.backgroundImage = `url(${imagePath})`;
                imgContainer.textContent = '';
                imgContainer.style.backgroundSize = 'cover';
                imgContainer.style.backgroundPosition = 'center';
            };
            if (!toon.custom) img.src = imagePath;
            
            const dropdown = wrapper.querySelector('.toon-dropdown');
            wrapper.insertBefore(imgContainer, dropdown);
            
            // Update abilities display
            this.updateAbilitiesDisplay(toon);
        }
    },
    
    /**
     * Update abilities display for selected toon
     */
    updateAbilitiesDisplay(toon) {
        const abilitiesContainer = document.getElementById('abilities-display');
        if (!abilitiesContainer) return;
        
        abilitiesContainer.innerHTML = '';
        
        if (!toon) {
            abilitiesContainer.style.display = 'none';
            return;
        }
        
        // Always show 2 ability boxes
        abilitiesContainer.style.display = 'flex';
        
        for (let i = 0; i < 2; i++) {
            const ability = i === 0 ? toon.ability : toon.ability2;
            
            const abilityBox = document.createElement('div');
            abilityBox.className = 'ability-box';
            
            if (ability) {
                // Extract (Active), (Passive), or (Toggle) from description
                const typeMatch = ability.description.match(/^\((Active|Passive|Toggle)\)\s*/);
                const abilityType = typeMatch ? ` (${typeMatch[1]})` : '';
                const cleanDescription = ability.description.replace(/^\((Active|Passive|Toggle)\)\s*/, '');
                
                // Add checkbox if ability has toggle
                if (ability.machineCompletionStackable) {
                    const toggleContainer = document.createElement('div');
                    toggleContainer.className = 'ability-toggle';
                    const counter = document.createElement('button');
                    counter.type = 'button';
                    counter.className = 'ability-stack-counter';
                    counter.title = `${ability.name}: left click or + adds a stack; right click or - removes one. 0 is off; maximum 25.`;
                    const refresh = () => {
                        const count = App.state.abilityStacks[ability.id] || 0;
                        counter.textContent = count;
                        counter.setAttribute('aria-label', `${ability.name}: ${count} stacks${count === 0 ? ', off' : ''}`);
                    };
                    const change = delta => {
                        App.state.abilityStacks[ability.id] = Math.max(0, Math.min(25, (App.state.abilityStacks[ability.id] || 0) + delta));
                        refresh();
                        App.updateDisplay();
                    };
                    counter.addEventListener('click', () => change(1));
                    counter.addEventListener('contextmenu', event => { event.preventDefault(); change(-1); });
                    counter.addEventListener('keydown', event => {
                        if (['-', 'ArrowDown', '+', 'ArrowUp'].includes(event.key)) {
                            event.preventDefault(); change(['-', 'ArrowDown'].includes(event.key) ? -1 : 1);
                        }
                    });
                    refresh();
                    toggleContainer.appendChild(counter);
                    abilityBox.appendChild(toggleContainer);
                } else if (ability.hasToggle) {
                    const toggleContainer = document.createElement('div');
                    toggleContainer.className = 'ability-toggle';
                    
                    const checkbox = document.createElement('input');
                    checkbox.type = 'checkbox';
                    checkbox.className = 'ability-checkbox';
                    checkbox.id = `ability-toggle-${ability.id}`;
                    checkbox.setAttribute('aria-label', ability.name);
                    checkbox.checked = false; // Default to off
                    
                    // Load saved state from localStorage (only for team abilities)
                    // Player abilities always start unchecked
                    const savedState = localStorage.getItem(`ability-${ability.id}-state`);
                    if (savedState !== null) {
                        checkbox.checked = savedState === 'true';
                    }
                    
                    // Save state when changed
                    checkbox.addEventListener('change', (e) => {
                        localStorage.setItem(`ability-${ability.id}-state`, e.target.checked);
                        // Trigger recalculation
                        if (window.App && window.App.updateDisplay) {
                            window.App.updateDisplay();
                        }
                    });
                    
                    toggleContainer.appendChild(checkbox);
                    abilityBox.appendChild(toggleContainer);
                }
                
                const title = document.createElement('div');
                title.className = 'ability-title';
                title.textContent = ability.name + abilityType;
                
                const description = document.createElement('div');
                description.className = 'ability-description';
                description.textContent = cleanDescription;
                
                abilityBox.appendChild(title);
                abilityBox.appendChild(description);
            } else {
                // Empty box
                abilityBox.classList.add('empty');
            }
            
            abilitiesContainer.appendChild(abilityBox);
        }
    },

    /**
     * Show/hide conditional stats selector
     */
    showConditionalStats(conditionalStats) {
        const container = document.getElementById('conditional-stats');
        
        if (!conditionalStats || conditionalStats.length === 0) {
            container.style.display = 'none';
            return;
        }

        container.style.display = 'block';
        const optionsDiv = container.querySelector('.stat-options');
        
        container.querySelector('.section-heading').textContent = conditionalStats[0].requiresAbility
            ? 'Soul Shield · enable below to choose' : 'Configuration';
        optionsDiv.innerHTML = conditionalStats.map((statSet, index) => `
            <label class="radio-option">
                <input type="radio" name="stat-set" value="${statSet.id}" ${index === 0 ? 'checked' : ''}>
                <span>${statSet.name}</span>
            </label>
        `).join('');
    },

    /**
     * Show toast notification
     */
    showToast(message) {
        const toast = document.getElementById('toast');
        toast.textContent = message;
        toast.classList.add('show');
        
        setTimeout(() => {
            toast.classList.remove('show');
        }, 3000);
    }
};
