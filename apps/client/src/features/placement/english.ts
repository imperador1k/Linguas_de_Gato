import type { CefrLevel } from '@ldg/shared';

export const tested = ['Grammar', 'Vocabulary', 'Reading', 'Listening'] as const;
export type Tested = (typeof tested)[number];
export type Item = { prompt: string; options: string[]; answer: number; audio?: string };
function q(prompt: string, correct: string, b: string, c: string, audio?: string): Item {
  // Distribute keys deterministically so the same question survives a reload.
  const answer = (prompt.length + correct.length + (audio?.length ?? 0)) % 3;
  const options = [b, c];
  options.splice(answer, 0, correct);
  return { prompt, options, answer, audio };
}
function hear(audio: string, prompt: string, correct: string, b: string, c: string) {
  return q(prompt, correct, b, c, audio);
}
type Bank = Record<Tested, Record<CefrLevel, [Item, Item, Item]>>;
export const english: Bank = {
  Grammar: {
    A1: [
      q('We ___ friends.', 'are', 'am', 'is'),
      q('She ___ in Porto.', 'lives', 'live', 'living'),
      q('I have ___ orange.', 'an', 'a', 'two'),
    ],
    A2: [
      q('They ___ home yesterday.', 'went', 'go', 'gone'),
      q('This bag is ___ than mine.', 'heavier', 'heavy', 'heaviest'),
      q('___ you see him last night?', 'Did', 'Do', 'Have'),
    ],
    B1: [
      q('I have lived here ___ 2020.', 'since', 'for', 'during'),
      q('I was cooking when the phone ___.', 'rang', 'ring', 'has rung'),
      q('If it rains tomorrow, we ___ inside.', 'will stay', 'stayed', 'would have stayed'),
    ],
    B2: [
      q('If I had known, I ___ you yesterday.', 'would have called', 'will call', 'would call'),
      q('I wish I ___ more time right now.', 'had', 'have', 'will have'),
      q('She suggested ___ a taxi.', 'taking', 'to take', 'us to take'),
    ],
    C1: [
      q('Rarely ___ such a convincing case.', 'have I heard', 'I have heard', 'I did hear'),
      q('The proposal, ___ merits are clear, is costly.', 'whose', 'which', 'that'),
      q('___ the report twice, I still missed the typo.', 'Having read', 'Having been read', 'To have read'),
    ],
    C2: [
      q('So subtle ___ that even experts missed it.', 'was the shift', 'the shift was', 'the shift had'),
      q(
        'I would sooner you ___ that in public yesterday.',
        'had not mentioned',
        'do not mention',
        'would not mention',
      ),
      q('___ it not been for the audit, the discrepancy would still be hidden.', 'Had', 'Were', 'Should'),
    ],
  },
  Vocabulary: {
    A1: [
      q('A chair is for…', 'sitting', 'drinking', 'reading the time'),
      q('The opposite of hot is…', 'cold', 'old', 'tall'),
      q('My parents have a boy and a girl. I’m the girl. The boy is my…', 'brother', 'uncle', 'father'),
    ],
    A2: [
      q('Please ___ the light. It’s dark.', 'turn on', 'take off', 'put away'),
      q('I need to buy bread. Where should I go?', 'A bakery', 'A library', 'A garage'),
      q('Can I ___ your pen? I’ll give it back.', 'borrow', 'lend', 'keep'),
    ],
    B1: [
      q('I missed the bus, so I had to ___ a taxi.', 'take', 'do', 'make'),
      q('She turned down the offer. She…', 'refused it', 'accepted it', 'forgot it'),
      q('A reliable person is someone you can…', 'count on', 'look after', 'run into'),
    ],
    B2: [
      q('We need to ___ a deadline.', 'meet', 'reach to', 'fit in'),
      q('I’m on the fence. I’m…', 'undecided', 'annoyed', 'relieved'),
      q('To bring up a sensitive issue is to…', 'mention it', 'resolve it', 'avoid it'),
    ],
    C1: [
      q('They glossed over the risks. They…', 'played them down', 'analysed them in depth', 'ruled them out'),
      q('A tentative agreement is…', 'provisional', 'binding', 'unanimous'),
      q('The results ___ doubt on that assumption.', 'cast', 'shed', 'pose'),
    ],
    C2: [
      q('A disingenuous apology lacks…', 'sincerity', 'eloquence', 'restraint'),
      q(
        'A pyrrhic victory is one that…',
        'costs more than it is worth',
        'comes as a surprise',
        'is won by a narrow margin',
      ),
      q(
        'To equivocate is to…',
        'avoid committing to a clear answer',
        'concede a point reluctantly',
        'make two claims consistent',
      ),
    ],
  },
  Reading: {
    A1: [
      q('“My name is Ben. I live in Rome.” Where does Ben live?', 'Rome', 'London', 'Paris'),
      q('“Open Monday to Friday.” Is the shop open on Sunday?', 'No', 'Yes', 'Only at night'),
      q('“Ana has two dogs and a cat.” How many dogs?', 'Two', 'One', 'Three'),
    ],
    A2: [
      q(
        '“Meet me at six outside the station. Bring a coat.” Where should you wait?',
        'Outside the station',
        'On the train',
        'At home',
      ),
      q(
        '“Tom works at a café, but today he is at home with a cold.” Why is Tom at home?',
        'He is ill',
        'It is his holiday',
        'The café is closed',
      ),
      q('“Tickets cost £8. Children under five go free.” What does a four-year-old pay?', 'Nothing', '£4', '£8'),
    ],
    B1: [
      q(
        '“The pool is closed for repairs until Friday. Members can use the gym at no extra cost.” What can members do on Tuesday?',
        'Use the gym for free',
        'Swim as usual',
        'Get a refund',
      ),
      q(
        '“I’d love to come, but I promised to cover a shift.” What is the writer doing?',
        'Declining an invitation',
        'Offering a lift',
        'Changing the venue',
      ),
      q(
        '“Return the bike by noon to avoid another day’s charge.” When will you pay extra?',
        'At 12:30 pm',
        'At 11 am',
        'At 9 am',
      ),
    ],
    B2: [
      q(
        '“The exhibition is small, yet I found myself going back twice.” What is implied?',
        'It rewarded another visit',
        'It was too crowded',
        'The tickets were cheap',
      ),
      q(
        '“We can hold the room until Thursday, provided the deposit arrives today.” What secures the hold?',
        'Payment today',
        'Payment on Thursday',
        'A call tomorrow',
      ),
      q(
        '“Sales rose, but so did the cost of attracting each customer.” What remains unclear?',
        'Whether profits rose',
        'Whether sales grew',
        'Whether acquisition cost increased',
      ),
    ],
    C1: [
      q(
        '“If longer meetings meant better decisions, our board would be infallible.” What is the tone?',
        'Sardonic',
        'Reassuring',
        'Apologetic',
      ),
      q(
        '“The findings are consistent with the theory, though hardly unique to it.” What does the author allow for?',
        'Rival explanations',
        'Fabricated data',
        'A definitive refutation',
      ),
      q(
        '“The policy survived the vote, if not the scrutiny that preceded it.” What does this suggest?',
        'Approval despite compelling criticism',
        'Rejection following debate',
        'An unchallenged consensus',
      ),
    ],
    C2: [
      q(
        '“Her defence of the reform is most persuasive where it strays furthest from its architects’ intentions.” What is the paradox?',
        'Its strongest case reinterprets its purpose',
        'Its designers opposed all reform',
        'Its critics dispute its novelty',
      ),
      q(
        '“The memoir’s silences tell us less about what was forgotten than about what could safely be remembered.” What shaped the account?',
        'The risks of disclosure',
        'The unreliability of dates',
        'An absence of records',
      ),
      q(
        '“The review stops just short of exonerating the minister, a distinction unlikely to survive tomorrow’s headlines.” What does the writer anticipate?',
        'An overstated vindication',
        'A more nuanced public debate',
        'An explicit indictment',
      ),
    ],
  },
  Listening: {
    A1: [
      hear('I have a red car.', 'What colour is the car?', 'Red', 'Blue', 'Black'),
      hear('My sister is ten years old.', 'How old is she?', 'Ten', 'Two', 'Twenty'),
      hear('I like apples.', 'What fruit do you hear?', 'Apples', 'Oranges', 'Pears'),
    ],
    A2: [
      hear('The train leaves at half past six.', 'When does the train leave?', '6:30', '6:15', '7:30'),
      hear(
        'It was sunny in the morning, but now it is raining.',
        'What is the weather like now?',
        'Rainy',
        'Sunny',
        'Snowy',
      ),
      hear(
        'Please buy milk and eggs. We have enough bread.',
        'What do they already have enough of?',
        'Bread',
        'Milk',
        'Eggs',
      ),
    ],
    B1: [
      hear(
        'I usually cycle to work, but my bike broke so I took the bus.',
        'How did the speaker travel today?',
        'By bus',
        'By bike',
        'By car',
      ),
      hear(
        'The appointment was moved from Tuesday to Thursday.',
        'When is the appointment now?',
        'Thursday',
        'Tuesday',
        'Wednesday',
      ),
      hear(
        'Leave your bags here and collect them after the tour.',
        'When should visitors collect their bags?',
        'After the tour',
        'During the tour',
        'Before the tour',
      ),
    ],
    B2: [
      hear(
        'I was going to turn the job down, but the flexible hours won me over.',
        'What changed the speaker’s mind?',
        'The schedule',
        'The salary',
        'The location',
      ),
      hear(
        'Unless we hear otherwise by noon, we’ll assume the meeting is going ahead.',
        'What happens if nobody calls?',
        'The meeting takes place',
        'The meeting is cancelled',
        'It moves to noon',
      ),
      hear(
        'I wouldn’t say it was a disaster, but I’m in no hurry to go back.',
        'What does the speaker mean?',
        'They were disappointed',
        'They loved it',
        'They have already rebooked',
      ),
    ],
    C1: [
      hear(
        'For all its obvious shortcomings, the scheme is hardly beyond repair.',
        'What is the speaker suggesting?',
        'The scheme can be salvaged',
        'It should be abandoned',
        'Its flaws are trivial',
      ),
      hear(
        'I’d take those figures with a pinch of salt, given who commissioned the survey.',
        'What concerns the speaker?',
        'Potential bias',
        'The publication date',
        'The sample size',
      ),
      hear(
        'The chair all but ruled out an extension, much to the relief of the panel.',
        'What did the panel probably want?',
        'To keep the deadline',
        'To postpone the decision',
        'To replace the chair',
      ),
    ],
    C2: [
      hear(
        'The report is nothing if not thorough, which is more than can be said for the response it elicited.',
        'What is criticised?',
        'The superficial reply',
        'The excessive research',
        'The delay in publication',
      ),
      hear(
        'Far be it from me to question his motives, but the timing was remarkably convenient.',
        'What does the speaker insinuate?',
        'He may have acted out of self-interest',
        'The timing was accidental',
        'His integrity is beyond doubt',
      ),
      hear(
        'That the measure proved popular is scarcely an argument for its wisdom, still less for its permanence.',
        'Which claim is most strongly challenged?',
        'That popularity justifies keeping it indefinitely',
        'That the measure was popular',
        'That it could be reviewed',
      ),
    ],
  },
};
