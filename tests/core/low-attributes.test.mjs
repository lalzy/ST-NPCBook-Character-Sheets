// Core rules: a very low attribute (2 or 1) costs on its skills' rolls and on how everyone reacts to the character, and
// reaction modifiers come in steps of 10 (a d100 system).
import test from 'node:test';
import assert from 'node:assert/strict';
import { CORE_RULES } from '../../src/core/core.js';
import { setRules, compute, skillRollBonus, toXml } from '../../src/engine/index.js';

const sheet = (attrs, more = {}) => ({ enabled: true, attrs, skills: [], traits: [], abilities: [], equipment: [], reactions: [], ...more });

test('a skill rolls a further -10 for an attribute of 2 and -20 for 1 (on top of (ATTR - 5) x 5)', () => {
    setRules(CORE_RULES);
    assert.deepEqual([3, 2, 1].map(v => skillRollBonus('Guile', { Guile: v })), [-10, -25, -40]);
    const c = compute(sheet({ Vigor: 8, Acuity: 6, Guile: 1 }, { skills: [{ name: 'Persuasion', attr: 'Guile', level: 40 }, { name: 'Blades', attr: 'Vigor', level: 40 }] }));
    assert.deepEqual(c.skills.map(s => s.roll), [0, 55]);
});

test('an attribute of 2 gives -10 and of 1 -20 to reactions from everyone (each attribute on its own); 3 and up nothing', () => {
    setRules(CORE_RULES);
    assert.deepEqual(compute(sheet({ Vigor: 5, Acuity: 5, Guile: 5 })).attrReactions, []);
    assert.deepEqual(compute(sheet({ Vigor: 3, Acuity: 5, Guile: 5 })).attrReactions, []);
    const c = compute(sheet({ Vigor: 11, Acuity: 2, Guile: 1 }));
    assert.deepEqual(c.attrReactions.map(x => [x.attr, x.mod]), [['Acuity', -10], ['Guile', -20]]);
    const xml = toXml(sheet({ Vigor: 11, Acuity: 2, Guile: 1 }, { reactions: [{ name: 'Beautiful', groups: [{ who: 'everyone', mod: 10 }] }] }));
    assert.match(xml, /<modifier name="Acuity 2" everyone="-10"\/>/);
    assert.match(xml, /<modifier name="Guile 1" everyone="-20"\/>/);
    assert.match(xml, /<modifier name="Beautiful" everyone="\+10"\/>/);
});
