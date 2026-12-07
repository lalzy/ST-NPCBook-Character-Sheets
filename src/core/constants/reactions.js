// Core reaction modifiers.
const reaction = (name, mod, effect) => ({ name, effect, groups: [{ who: 'everyone', mod }] });
export const CORE_REACTIONS = [
    reaction('Ugly', -10, 'Unpleasant to look at.'),
    reaction('Beautiful', 10, 'Striking looks.'),
    reaction('Life of the crowd', 10, 'Charming and fun company.'),
    reaction('Socially awkward', -10, 'Says the wrong thing at the wrong time.'),
    reaction('Severely disfigured', -20, 'Terrible scars or deformities.'),
    reaction('Poor hygiene', -5, 'Smells, and looks it.'),
    { ...reaction('Arrogant', -5, 'Looks down on everyone: -10 to its own social skill rolls too.'), stats: 'Persuasion -10; Deception -10; Intimidation -10' },
    // an Orc's and a wolf beastkin's (their race brings it)
    reaction('Unsettling', -10, 'Something about it is off: people are wary of it.'),
];
