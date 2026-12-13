const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, scenario } = require('./helpers/engine.cjs');

const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} != ${expected}`);
function stats(engine, state) {
    return engine.Calculator.calculateFinalStats(state.selectedToon, state.equippedTrinkets, state.activeAbilities,
        state.activeItems, state.selectedConditionalStat, state.teamSize, state.machineCompletionCount, state).final;
}

test('Advanced BASE edits precede ordinary trinket multipliers', () => {
    const e = loadEngine();
    close(stats(e, scenario(e.DataLoader.getToon('poppy'), {
        customStats: { walkSpeed: 18 }, equippedTrinkets: [e.DataLoader.getTrinket('dog_plush')]
    })).walkSpeed, 19.8);
});

test('Looey healing requires changing the selected heart scenario; maximum health remains three', () => {
    const e = loadEngine(), toon = e.DataLoader.getToon('looey');
    const state = scenario(toon, { selectedConditionalStat: toon.conditionalStats.find(x => x.id === 'looey_1heart') });
    close(stats(e, state).walkSpeed, 21);
    state.activeItems = [{ item: e.DataLoader.getItem('bandage'), count: 1 }];
    close(stats(e, state).walkSpeed, 21);
    state.selectedConditionalStat = toon.conditionalStats.find(x => x.id === 'looey_3hearts');
    close(stats(e, state).walkSpeed, 15);
    assert.equal(stats(e, state).hearts, 3);
});

test('Tech Savvy removes five work units at both normal and doubled extraction', () => {
    const e = loadEngine();
    for (const extractionSpeed of [1, 2]) {
        const state = scenario(e.DataLoader.getToon('poppy'), { customStats: { extractionSpeed } });
        close(e.Calculator.calculateMachineStatsFromState(state).default.defaultTime, 45 / extractionSpeed);
        state.cards.techSavvy = true;
        close(e.Calculator.calculateMachineStatsFromState(state).default.defaultTime, 40 / extractionSpeed);
    }
});

test('Astro uses the updated base stats and models receipt of one Nap Time pulse', () => {
    const e = loadEngine();
    const astro = e.DataLoader.getToon('astro');
    const caster = scenario(astro);
    close(stats(e, caster).stamina, 125);
    close(stats(e, caster).extractionSpeed, 1.2);
    close(stats(e, caster).staminaRegen, 3.6);
    close(e.Calculator.calculateMachineStatsFromState(caster).default.defaultTime, 37.5);

    const recipient = scenario(e.DataLoader.getToon('poppy'), { activeAbilities: [astro.ability, astro.ability] });
    close(stats(e, recipient).staminaRegen, 3.6);
    close(stats(e, recipient).stamina, 150);
    recipient.activeAbilities = [];
    close(stats(e, recipient).staminaRegen, 2.4);
});

test('Item buffs do not simulate pickups for Whispering Flower', () => {
    const e = loadEngine();
    const state = scenario(e.DataLoader.getToon('poppy'), {
        // Explicit held inventory; the equivalent tile count supports older production snapshots.
        equippedTrinkets: [{ trinket: e.DataLoader.getTrinket('whispering_flower'), count: 2 }],
        heldItemCount: 2
    });
    close(stats(e, state).staminaRegen, 3.12);
    state.activeItems = [{ item: e.DataLoader.getItem('speed_candy'), count: 3 }];
    close(stats(e, state).staminaRegen, 3.12);
});

test('Flower uses held inventory once, ignores legacy tile copies and preserves it in machine snapshots', () => {
    const e = loadEngine();
    const state = scenario(e.DataLoader.getToon('boxten'), {
        equippedTrinkets: [{ trinket: e.DataLoader.getTrinket('whispering_flower'), count: 25 }]
    });
    for (const [heldItemCount, expected] of [[0, 2.4], [1, 2.76], [3, 3.48]]) {
        state.heldItemCount = heldItemCount;
        close(stats(e, state).staminaRegen, expected);
        const clone = e.Calculator._cloneCalculationState(state);
        assert.equal(clone.heldItemCount, heldItemCount);
        close(e.Calculator.calculateStatsFromState(clone).final.staminaRegen, expected);
    }
    state.equippedTrinkets = [];
    close(stats(e, state).staminaRegen, 2.4);
});

test('Flower permits Bassie four held items, caps other Toons at three and rejects fractional snapshots', () => {
    const e = loadEngine();
    const state = scenario(e.DataLoader.getToon('bassie'), {
        equippedTrinkets: [e.DataLoader.getTrinket('whispering_flower')], heldItemCount: 4
    });
    close(stats(e, state).staminaRegen, 3.84);
    state.selectedToon = e.DataLoader.getToon('boxten');
    close(stats(e, state).staminaRegen, 3.48);
    for (const heldItemCount of [-1, 1.5, Infinity]) {
        state.heldItemCount = heldItemCount;
        close(stats(e, state).staminaRegen, 2.4);
    }
});

test('Waxwell fatigue and Stamina Candy remain separate from the Flower inventory snapshot', () => {
    const e = loadEngine(), toon = e.DataLoader.getToon('waxwell');
    const state = scenario(toon, { equippedTrinkets: [e.DataLoader.getTrinket('whispering_flower')], heldItemCount: 3 });
    close(stats(e, state).staminaRegen, 1.74);
    e.localStorage.setItem(`ability-${toon.ability.id}-state`, 'true');
    close(stats(e, state).staminaRegen, 3.48);
    state.activeItems = [{ item: e.DataLoader.getItem('stamina_candy'), count: 1 }];
    close(stats(e, state).staminaRegen, 5.22);
    assert.equal(state.heldItemCount, 3);
});

test('Zero Great Rate survives machine snapshots and earns no Stress Ball stacks', () => {
    const e = loadEngine();
    const state = scenario(e.DataLoader.getToon('poppy'), { equippedTrinkets: [e.DataLoader.getTrinket('stress_ball')] });
    assert.equal(e.Calculator._cloneCalculationState(state).skillCheckSuccessRate, 0);
    const machine = e.Calculator.calculateMachineStatsFromState(state);
    assert.equal(machine.default.expectedSuccessfulChecks, 0);
    assert.equal(machine.maxStressBallStacks, 0);
});

test('cascade segments retain precision for tiny progress between recurring events', () => {
    const { Calculator } = loadEngine();
    const segment = Calculator._calculateMachineSegment(0.0004, 0, 1, 3, 45, 1);
    close(segment.unitsRemaining, 44.9988);
    close(segment.unitsCompleted, 0.0012);
});

test('extreme Stress Ball forecasts stop without reporting partial times or stacks as final', () => {
    const e = loadEngine();
    const state = scenario(e.DataLoader.getToon('poppy'), {
        customStats: { extractionSpeed: 0.01, skillCheckAmount: 0, skillCheckChance: 1 },
        skillCheckSuccessRate: 1,
        equippedTrinkets: [e.DataLoader.getTrinket('stress_ball')]
    });
    const machine = e.Calculator.calculateMachineStatsFromState(state);
    assert.equal(machine.default.defaultTime, 4500);
    assert.equal(machine.default.forecastUnavailable, true);
    assert.equal(machine.default.averageTime, null);
    assert.equal(machine.default.expectedSkillChecks, null);
    assert.equal(machine.maxStressBallStacks, null);
    assert.ok(machine.cascadeBreakdown.length > 0 && machine.cascadeBreakdown.length <= 256);

    state.equippedTrinkets = [];
    const noRecurringEvents = e.Calculator.calculateMachineStatsFromState(state);
    assert.equal(noRecurringEvents.default.forecastUnavailable, false);
    assert.equal(noRecurringEvents.default.averageTime, 4500);
});

test('Train Whistle blocks selected Slow while other debuffs still apply', () => {
    const e = loadEngine();
    const state = scenario(e.DataLoader.getToon('poppy'), {
        equippedTrinkets: [e.DataLoader.getTrinket('train_whistle')], debuffs: { slow: 2, confused: 1 }
    });
    close(stats(e, state).walkSpeed, 15);
    close(stats(e, state).extractionSpeed, 0.75);
    state.equippedTrinkets = [];
    close(stats(e, state).walkSpeed, 11.25);
});

test('Multiple selected Bobette auras apply once', () => {
    const e = loadEngine(), bobette = e.DataLoader.getToon('bobette');
    const aura = [bobette.ability, bobette.ability2].find(x => x?.id === 'bobette_festive_aura');
    assert.ok(aura);
    const state = scenario(e.DataLoader.getToon('poppy'), { activeAbilities: [aura] });
    const once = stats(e, state);
    state.activeAbilities.push(aura);
    close(stats(e, state).walkSpeed, once.walkSpeed);
    close(stats(e, state).staminaRegen, once.staminaRegen);
});

test('Waxwell Ignite removes intrinsic Tired II without adding a timer', () => {
    const e = loadEngine(), toon = e.DataLoader.getToon('waxwell'), state = scenario(toon);
    close(stats(e, state).staminaRegen, 1.2);
    e.localStorage.setItem(`ability-${toon.ability.id}-state`, 'true');
    close(stats(e, state).staminaRegen, 2.4);
});

test('Painted Machines give relative Chance and Extraction without the retired aura penalties', () => {
    const e = loadEngine(), toon = e.DataLoader.getToon('brusha'), state = scenario(toon);
    const off = stats(e, state);
    e.localStorage.setItem(`ability-${toon.ability.id}-state`, 'true');
    const painted = stats(e, state);
    close(painted.extractionSpeed, 1.25);
    close(painted.skillCheckChance, 0.2875);
    close(painted.skillCheckSize, off.skillCheckSize);
    close(painted.walkSpeed, 15);
    close(painted.runSpeed, 25);
    const machine = e.Calculator.calculateMachineStatsFromState(state);
    close(machine.default.defaultTime, 36);
    // Paint is persistent on the Machine, not an expiring 15-second cooldown buff.
    assert.equal(e.Calculator._getTimedMachineAbilityItems(toon, []).length, 0);
    close(e.Calculator.calculateStatsFromState(e.Calculator._cloneCalculationState(state)).final.skillCheckChance, 0.2875);
});

test('One painted Machine applies once across player and teammates while Shelly remains independent', () => {
    const e = loadEngine(), brusha = e.DataLoader.getToon('brusha');
    const shelly = e.DataLoader.getToon('shelly').ability;
    const state = scenario(e.DataLoader.getToon('poppy'), { activeAbilities: [brusha.ability, brusha.ability] });
    close(stats(e, state).extractionSpeed, 1.25);
    close(stats(e, state).skillCheckChance, 0.2875);
    state.selectedToon = brusha;
    e.localStorage.setItem(`ability-${brusha.ability.id}-state`, 'true');
    close(stats(e, state).extractionSpeed, 1.25);
    state.activeAbilities.push(shelly, shelly);
    close(stats(e, state).extractionSpeed, 1.25 * 1.75 * 1.75);
    e.localStorage.setItem(`ability-${brusha.ability.id}-state`, 'false');
    close(stats(e, state).extractionSpeed, 1.25 * 1.75 * 1.75);
});

test('Paint Bucket speed is a Brusha-only independent snapshot; ordinary flat Chance applies first', () => {
    const e = loadEngine(), toon = e.DataLoader.getToon('brusha');
    const state = scenario(toon, { equippedTrinkets: [e.DataLoader.getTrinket('paint_bucket')], paintBucketBoost: true });
    close(stats(e, state).walkSpeed, 18.75);
    close(stats(e, state).runSpeed, 31.25);
    close(stats(e, state).extractionSpeed, 1);
    close(stats(e, state).skillCheckChance, 0.35);
    e.localStorage.setItem(`ability-${toon.ability.id}-state`, 'true');
    close(stats(e, state).skillCheckChance, 0.4025);
    close(stats(e, state).walkSpeed, 18.75);
    const cloned = e.Calculator._cloneCalculationState(state);
    assert.equal(cloned.paintBucketBoost, true);
    close(e.Calculator.calculateStatsFromState(cloned).final.walkSpeed, 18.75);
    state.paintBucketBoost = false;
    close(stats(e, state).walkSpeed, 15);
    state.paintBucketBoost = true;
    state.selectedToon = e.DataLoader.getToon('poppy');
    close(stats(e, state).walkSpeed, 15);
    close(stats(e, state).skillCheckChance, 0.35);
    state.selectedToon = toon;
    state.equippedTrinkets = [];
    close(stats(e, state).walkSpeed, 15);
});

test('Coal uses nearby Twisteds and a flat Toon-specific stealth penalty', () => {
    const e = loadEngine();
    const state = scenario(e.DataLoader.getToon('poppy'), { equippedTrinkets: [e.DataLoader.getTrinket('coal_trinket')] });
    close(stats(e, state).walkSpeed, 15);
    state.nearbyTwisteds = 1;
    close(stats(e, state).stealth, 8.75);
    close(stats(e, state).runSpeed, 25 * 1.015);
    state.selectedToon = e.DataLoader.getToon('coal');
    state.nearbyTwisteds = 4;
    close(stats(e, state).stealth, 0);
    close(stats(e, state).walkSpeed, 17.5 * 1.06);
});

test('Peppermint Icing applies only to Ginger and caps at three missing Hearts', () => {
    const e = loadEngine();
    const state = scenario(e.DataLoader.getToon('ginger'), {
        equippedTrinkets: [e.DataLoader.getTrinket('peppermint_icing')], missingTeamHearts: 5
    });
    close(stats(e, state).runSpeed, 22.5 * 1.15);
    close(stats(e, state).stamina, 150);
    state.selectedToon = e.DataLoader.getToon('poppy');
    close(stats(e, state).runSpeed, 25);
});

test('Crumby affects extraction forecasts and regeneration unless immune', () => {
    const e = loadEngine();
    const state = scenario(e.DataLoader.getToon('poppy'), { debuffs: { crumby: true } });
    close(stats(e, state).staminaRegen, 1.68);
    close(e.Calculator.calculateMachineStatsFromState(state).default.defaultTime, 50);
    state.selectedToon = e.DataLoader.getToon('ribecca');
    close(stats(e, state).extractionSpeed, 1);
});
