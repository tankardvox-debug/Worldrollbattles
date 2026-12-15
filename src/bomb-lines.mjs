// PASS THE BOMB: the written lines. Slots: {A} thrower, {D} defender, {a} thrower's final roll, {d} defender's final roll, {H} holder, {X} exploded country, {M} a neighbour, {N} count.
// Condition tags at the start of a line: [aL] a<=9  [aH] a>=12  [dL] d<=9  [dH] d>=12 (so a joke about a roll is only used when the roll really fits). Tags are stripped before display.
// Rules: short (bubbles hold about 2 lines of 28 characters), a little funny, gender-neutral, no real tragedies, no jokes about real people or ethnic groups.
export const DROP = [
  "{H} has a new hat.", "Oh no. A bomb. For {H}?", "Why is it always {H}?", "Is it a gift? It is ticking.", "I did not order a bomb.", "It is warm. Why is it warm?",
  "Hello, tiny problem.", "Nobody panic. Me first.", "I always get the heavy ones.", "Wrong address. Surely.", "Can someone hold this? Please?", "It looks smug.",
  "Fine. How hard can it be?", "This is not on my schedule.", "I was having a nice day.", "It smells like fireworks.", "Do I have to keep it?", "Does it come with a manual?",
  "Great. A hot potato with a fuse.", "It is round. So am I.", "I will hold it. Briefly.", "Bad day to be {H}.", "{H} did not sign up for this.", "Is this a prank? Say it is a prank.",
  "I will just stand here and sweat.", "It is quite shiny, actually.", "I hope it is a dud.", "Look at that fuse. Lovely. Terrible.", "It fits perfectly. Worse.", "Please let it be a balloon.",
  "Who threw this?", "That is a lot of fuse.", "I should have stayed home.", "Smells like trouble.", "Not today, bomb.", "How long is a fuse, anyway?",
  "I knew this week would be odd.", "Do not look at me. Look at it.", "I am calm. I am very calm.", "Maybe if I ignore it.", "It is staring.", "Yes, I see it. I hate it.",
  "This is going to be a story.", "Just a quick hold. Totally fine.", "So much for a quiet day.", "Is it supposed to hiss?", "It is heavier than it looks.", "I am too good-looking for this.",
  "Somebody call my neighbours.", "Cute. It has a face.", "Interesting. Awful. Interesting.", "Do I look like a safe?", "Please be gentle, bomb.", "Tick tock. Rude.",
  "Right. Plan: throw it.", "I feel chosen. I hate it.", "My hands are small. Hold on.", "That cannot be legal.", "Okay, okay, okay.", "This bomb has opinions.",
  "{H}? Hold a bomb? Sure. Why not.", "I only came for the snacks.", "It is ticking in time. Annoying.", "Is that my name on it?", "That is going to be loud.", "Can I return it?",
  "It is making eye contact.", "Excuse me, this is mine now?", "I would like a word with management.", "Why does it sparkle?", "It came with a free sparkle.", "I have never held a bomb. I hate it.",
];
export const AIM = [
  "Sorry, {D}!", "Nothing personal, {D}.", "Think fast, {D}.", "Heads up, {D}!", "Catch, {D}!", "Over to you, {D}.", "No hard feelings, {D}.", "Hold this, {D}.", "Your turn, {D}.", "Brace yourself, {D}.",
  "Surprise, {D}!", "Good luck, {D}.", "I owe you one, {D}.", "Please, {D}!", "Be gentle, {D}.", "Hot potato, {D}!", "Here you go, {D}.", "Look after it, {D}.", "You are closest, {D}.", "Do not drop it, {D}.",
  "I believe in you, {D}.", "{D}, take it. Please.", "Quick, {D}, catch.", "{D}, you have great hands.", "I have to, {D}. Sorry.", "Watch this, {D}.", "Pass it on, {D}!", "{D}, you will love it.",
  "{D}, do not look at the fuse.", "Aiming at {D}. Nothing personal.", "Special delivery for {D}.", "{D}, you are up.", "{D}, call it a gift.", "Say thank you, {D}.", "Easy does it, {D}.", "Incoming, {D}!",
];
// the defender reacts as the throw comes in, before anyone rolls (no roll claims here)
export const PRE = [
  "Is it meant to tick like that?", "{A}, put it down. Slowly.", "Do not even think about it, {A}.", "Why are you looking at me, {A}?", "Me? Again?", "Not me. Never me.", "Aim somewhere else, {A}.", "Is that really necessary?",
  "Dice, be kind.", "I have a good feeling about this.", "I am very busy this week.", "Please pick someone else.", "I have no hands for this.", "{A}, we are friends.", "I would rather not.", "Eyes on the dice.",
  "This is going to be close.", "I can hear it ticking from here.", "Do you have to throw it at me?", "I have never been so calm.", "Hold on, let me stretch.", "Bring it, {A}.", "Throw softly, please.", "I am ready. I think.",
  "My neighbours are watching.", "I am not afraid. My borders are.", "Wait, wait, wait.", "Think about what you are doing.", "I just got comfortable.", "I did nothing to deserve this.", "I will roll very hard.", "Lucky dice, do your thing.",
  "I have a lot of plans.", "Please do not drop it near me.", "Are you sure about this?", "I have a bad feeling.", "Can we talk about this?", "{A}, I trusted you.", "Oh, here it comes.", "That bomb is looking at me.",
  "Not the flag, {A}!", "I need a moment.", "Count me out.", "I am wearing my lucky flag.", "Whatever you roll, I roll more.", "This is my moment.", "I did the stretching.", "Is this the part where I panic?",
  "I am a natural at dice.", "Let me guess: I am next.", "Bold move, {A}.", "I knew it would be me.", "Make it quick, {A}.", "I have caught worse.", "It has your name on it, {A}.", "Do I look like a catcher?",
  "Tell it to go home.", "Every time. Every time!", "I will not be caught.", "Roll high. Roll high. Roll high.", "No refunds.", "Oh, you are throwing at me. Cute.", "I have a stern look prepared.", "Have you considered not?",
  "Why me?", "Please no.", "Oh, good. My turn to worry.", "Is it warm? It looks warm.", "I am going to need a bigger plan.", "{A}, you are making a mistake.", "Dice gods, I have always been nice.", "I am too pretty to explode.",
  "Right. Face it like a flag.", "Do your worst, {A}.", "I will meet it with dignity.", "I hope you miss, {A}.", "Something tells me this is bad.", "I am wearing my brave face.", "Hold my snacks.", "This is not how I planned today.",
];
// speaker = the new holder (the defender who lost the roll)
export const CAUGHT = [
  "It is warm.", "Rude, {A}.", "[aH]{a}? Really? {d} is not enough?", "[aH]Oh, you rolled a {a}. Wonderful.", "[dL]A {d}? I had a plan. It failed.", "I felt that.", "Thanks, {A}. Truly.", "I should have ducked.",
  "That was on purpose.", "You owe me, {A}.", "My hands are full now.", "I knew it. I knew it!", "It likes me, apparently.", "Great. Now it is mine.", "{A}, we will talk later.", "That is a very hot potato.",
  "[aH]Wow. {a}. Good for you, {A}.", "[dL]{d}! My dice lied to me.", "Take it back. Please?", "It is heavier than it looked.", "Who raised you, {A}?", "I will remember this.", "That is not fair.", "I want a rematch.",
  "So that is how it is.", "I am so annoyed.", "Hold on, it is ticking louder.", "Thanks a lot, {A}.", "My lucky flag failed me.", "I take it all back.", "Please, somebody, hold this.", "Okay. Calm. Calm. Not calm.",
  "[aH]That was a {a}. I hate that.", "[dL]I rolled a {d}. A {d}!", "{A} is a menace.", "It is looking at me again.", "I am not good at this.", "I should have rolled higher.", "I think I scorched my flag.", "Fine. Fine. Fine.",
  "Ow. Ow. Ow.", "It is a very loud tick.", "That was a mistake, {A}.", "Gah. Gah. Gah.", "Who invited this bomb?", "I blame the dice.", "I need a hug.", "Somebody tell it to leave.",
  "I am going to throw it so hard.", "My turn to be dramatic.", "Alright, {A}, you win this one.", "Pass the pain along. That is the rule.", "Unbelievable. Truly.", "Hot. Hot. Hot.", "This is why I stay home.", "I will get you back, {A}.",
  "[dL]A {d}. The dice are laughing.", "[aH]{a}. Show-off.", "That roll was personal, {A}.", "Oh, it is heavy and hot.", "I trusted the dice. Never again.", "Do you get a medal, {A}?", "I am calm. I am furious.", "It is smiling at me.",
  "[dL]With a {d} I never stood a chance.", "[aH]A {a}! That is just rude.", "I want my bomb-free life back.", "I will pass this on with interest.", "Now it is my problem.", "That is the last time I stand still.", "Somebody get me a bucket.", "It followed me home.",
];
// speaker = the defender who won the roll
export const DODGED = [
  "Nope! Not tonight.", "[dH]A {d}! I am a genius.", "[aL]Is {a} all you have, {A}?", "[aL]{a}? Adorable.", "Try again, {A}.", "Dodged it. Easy.", "Not today, {A}.", "Missed me!",
  "Better luck next time.", "Sorry, no.", "[dH]Hah! A {d} says no.", "That was cute, {A}.", "Keep it, {A}. You earned it.", "I am untouchable.", "The dice love me.", "Not on my watch.",
  "{A}, you throw like a pigeon.", "I will pass. Thanks.", "Hold it a little longer, {A}.", "My {d} beats your {a}.", "[dH]I rolled a {d} on purpose.", "[aL]Wow. {a}. Tragic.", "I saw that coming.", "Maybe next round, {A}.",
  "Do not drop it on me.", "Whew. That was close. Not.", "Send it back, {A}.", "I believe in you, {A}. A little.", "Told you.", "Nice try. Seriously.", "I am practically a wall.", "No bomb for {D}.",
  "Better luck with your next target.", "I never doubted it.", "I have the reflexes of a cat.", "[aL]A {a}? I have seen better.", "You can try again. I am ready.", "Not even close, {A}.", "I almost felt sorry. Almost.", "Bounce, bomb, bounce.",
  "I think the dice like me.", "Ha ha. Ha ha. Ha.", "That was fun. Do it again.", "Sit down, bomb.", "[dH]I am very proud of that {d}.", "Wrong flag, {A}.", "That is a no from {D}.", "Nice arm. Terrible aim.",
  "I am a dice whisperer.", "The bomb stays with you, {A}.", "I will send a thank-you card.", "I have never felt so alive.", "Dodge. Duck. Dive. Done.", "Close, {A}. Not close enough.", "You should see my other rolls.", "{A}, hold your bomb with pride.",
];
// speaker = the thrower after losing the roll
export const AFTER_DODGE = [
  "Rats.", "[aL]A {a}. Of course.", "[dH]{d}? Lucky.", "I will try again.", "Why will it not leave?", "I swear I aimed.", "It is stuck to me.", "The dice hate me.",
  "Okay, new plan.", "One more try.", "Hands, do your job.", "It came back.", "This is going badly.", "I blame the dice.", "My luck is on holiday.", "It likes me, apparently.",
  "I am holding it. Still.", "Rude of {D}.", "That did not work.", "Hmph.", "Hold still, {D}.", "[aL]I rolled a {a}. I am sorry.", "Not my day.", "Who invented d20s?",
  "I will aim higher.", "Fine. Round two.", "This bomb is clingy.", "Why are the dice like this?", "Let me think. Let me think.", "I should have stretched.", "Typical.", "Sigh.",
  "The universe says no.", "I am getting warm.", "Next time, {D}.", "I will get you, {D}.", "Okay, maybe someone else.", "So close. Not close.", "I need better dice.", "I did the dice dance.",
  "Hm. Hm. Hm.", "No, no, no, no.", "[aL]A {a} is still a number.", "{D} is too lucky.", "I will take the bomb for a walk.", "Warm hands, cold luck.", "It has grown on me. Awful.", "Is this thing on?",
];
// speaker = the thrower after the bomb landed on the defender
export const AFTER_CAUGHT = [
  "Sorry, {D}!", "Good luck, {D}.", "It had to be someone.", "You are a natural.", "Teamwork!", "Nothing personal.", "I owe you one.", "You will be fine.", "Blame the dice.", "It suits you.",
  "Hang in there, {D}.", "[aH]I rolled a {a}. Sorry.", "Be brave, {D}.", "Tag, you are it.", "Think of it as a gift.", "You handle it better.", "I will cheer for you.", "Do not look at me like that.",
  "It is not personal. It is dice.", "At least it is warm.", "Pass it quick, {D}.", "I am so relieved.", "Whew. Thank you, {D}.", "Better you than me.", "Look after it, {D}.", "You are my hero, {D}.",
  "I will send flowers.", "That was a lovely roll for me.", "Do not blame me, {D}.", "You have my full support.", "I feel lighter already.", "Try not to explode, {D}.", "Remember: I was nice about it.",
];
// speaker = the country that just blew up (ghost bubble, after the bang). {M} = one of its neighbours still in
export const LAST = [
  "Tell the map I was brave.", "Tell {M} I held on.", "Goodbye, cruel map.", "I regret nothing. Maybe one thing.", "Look after my borders, {M}.", "{M}, you can have my snacks.", "I was a good ball.", "My flag looked great, right?",
  "Please remember me fondly.", "At least I looked good.", "Tell the others I tried.", "That went well. For the bomb.", "I should have rolled higher.", "I forgive the dice. Mostly.", "Tell my neighbours I was kind.", "Save me a seat.",
  "I did my best. My best was soot.", "Do not clap.", "Nobody ruin my map.", "It was a good run.", "Give my islands a good home.", "I blame the dice.", "Take care of {M} for me.", "Do not forget me.",
  "I will haunt the leaderboard.", "Anyone want my flag?", "Tell my story. Make it flattering.", "It was an honour. Mostly.", "Leave me a corner of the map.", "Well. That was loud.", "Is this what burnt toast feels like?", "{M}, water my plants.",
  "I am not crying. It is smoke.", "Tell them I went out with a bang.", "Look on the bright side: I am done.", "See you in the next round. Oh.", "Tell everyone I won the argument.", "Please spell my name right.", "Do not let {M} win.", "I knew it was me.",
  "Ouch.", "Cool. Cool cool cool.", "This is fine.", "I have seen the other side. It is grey.", "Make the map look nice without me.", "Thank you for having me.", "I am so toasty.", "Could someone fan me?",
  "Tell {M} the dice are rigged. They are not.", "I would like a rematch.", "Good luck, everybody. Truly.", "I left the oven on.", "Remember me as a legend.", "That is a lot of smoke.", "At least I had a plan.", "I am officially dramatic.",
  "{M}, you were a good neighbour.", "Tell the dice I said hello.", "I think I am a little bit burnt.", "Worth it. Almost.", "I would do it again. No.", "My eyebrows are gone.", "Please do not step on me.", "Write that I was a close one.",
  "I held it like a pro.", "I am a statue now.", "Somebody tell the bomb thanks.", "Next time, I roll first.", "Enjoy the quiet, {M}.", "I was ahead. Briefly.", "Tell them I smiled.", "I blame the fuse.",
  "Goodbye, flag. Goodbye, borders.", "That was rude. Nicely done though.", "I am ash and happy.", "Remember the good rolls.", "Give my regards to the d20.", "Careful, {M}. It is hot.", "The fuse had the last word.", "I went with dignity. And smoke.",
];
// speaker = the survivor standing next to the one who blew up
export const PARTNER = [
  "{X} is gone. Just like that.", "I was standing right there.", "Moment of silence for {X}.", "That was loud.", "I can taste smoke.", "Rest in pieces, {X}.", "That could have been me.", "My ears are ringing.",
  "Whoa. Whoa. Whoa.", "{X} did not even say goodbye.", "I am fine. Mostly fine.", "Phew. Not me.", "Somebody sweep up {X}.", "That is a lot of confetti.", "I will miss {X}. A little.", "Did you see that?",
  "I need to sit down.", "That was one big bang.", "Good news: I am still here.", "Bad news: so is the bomb.", "I will light a candle for {X}.", "I smell burnt flag.", "Poor {X}. They held on well.", "I think I got some on me.",
  "Okay. Okay. Breathe.", "I am keeping my distance now.", "{X} had a great flag.", "That was close. Too close.", "It was quick. Probably.", "Well. That happened.", "Not me! Not me!", "Wow. Intense.",
  "I will take the long way home.", "I will be honest: I screamed.", "Who is next? Not me.", "My flag is fine, right?", "That was rude of the bomb.", "{X}, you were a good neighbour.", "I felt the shockwave.", "Everybody stay calm. Especially me.",
  "That is going to leave a mark on the map.", "Is anyone else shaking?", "I should have stood further back.", "That was the loudest tick ever.", "Maybe the next one is a dud.", "I was never here.", "I need a very long rest.", "Right. Next bomb. No problem.",
];
export const BANTER_REACT = [
  "{X} just blew up. I live next door.", "{X} is gone. Thoughts, everyone?", "Rest in pieces, {X}.", "I felt that from over here.", "Is it me or is it quiet without {X}?", "{X} had a good run.", "Poor {X}. They held on well.", "That was a big bang for {X}.",
  "I will miss {X}. A little.", "Somebody sweep up {X}.", "I saw {X} go. It was loud.", "Nobody tell {X}. Oh.", "{X} did not even say goodbye.", "Moment of silence for {X}.", "That could have been me. It was {X}.", "Strange. Peaceful. Smoky.",
  "My ears are still ringing.", "{X} was my favourite neighbour.", "Did you see {X} go?", "{X} is a little crispy now.", "Everyone, look at the hole where {X} was.", "I never liked how loud {X} was. Now it is so quiet.", "{X} was right there a minute ago.", "I had a plan for {X}'s snacks.",
];
export const BANTER_WORRY = [
  "I am standing very, very still.", "Anyone want to swap places?", "I will just stay over here.", "I am too far away. Right?", "I will keep my borders tidy.", "Is it getting hot? It is getting hot.", "The bomb has to pass through me, does it not?", "I do not like the odds.",
  "I am a very boring target. Truly.", "Do not look at me. Look at them.", "I have a plan. It is hiding.", "My neighbours are disappearing.", "It is getting lonely out here.", "I hope the next one picks someone else.", "Hm. I am staying very still.", "I will pretend to be a rock.",
  "Honestly, I would like to leave.", "Between us, I am a little scared.", "My plan is to be forgettable.", "The bomb has no reason to pick me.", "Is it warm in here?", "Please aim elsewhere.", "I am not even sweating. Much.", "I will hide behind a neighbour.",
  "Do not mention my name near the bomb.", "{M}, you look nervous. Good.", "I am practicing my calm face.", "If it comes, I will be polite.", "I can hear ticking. It is my heart.", "Okay. What is the plan? Is there a plan?", "I have started saying goodbye to my snacks.", "I would be a terrible bomb holder.",
];
export const BANTER_FUTURE = [
  "{N} left. Cosy.", "{N} of us. Who is next?", "{N} left and counting.", "{N} left. Nerves of steel.", "Down to {N}. Wow.", "{N} remain. Someone is smug.", "It is {N} now. Time flies.", "{N} left. I can smell fireworks.",
  "Only {N}. The odds are rising.", "{N} left. I like my odds. No I do not.", "Only {N} of us now. Cosy.", "{N} still in. It will get tense.", "We are down to {N}. Interesting.", "The ring gets smaller from here.", "It is going to come down to nerves.", "I think the quiet ones will last.",
  "Somebody has to win. It might be me.", "Anything can happen with {N} left.", "The big ones will fall soon.", "It only takes one bad roll.", "Whoever wins gets a very empty map.", "{N} left. The map is starting to look lonely.", "{N} left and I still have my flag.", "With {N} left, every roll matters.",
];
export const WIN = ["I won. I think. Is this real?", "Last ball standing. Hello, world.", "Nobody left to throw it at.", "I held the fuse. The fuse held me.", "I am the last one. Please clap."];
export const REROLL = [
  "Same number? Again.", "A tie. Naturally.", "Equal. Roll again.", "Ties do not count. Again!", "Identical. Suspicious.", "Same roll. Roll again.", "Twins. How rude.", "Matching numbers. Dice, behave.", "A tie! Do it over.", "Once more, with feeling.",
  "Equal rolls. Awkward.", "That is a tie. Again, please.", "Same again? Fine.", "Dead heat. Roll again.", "Nobody wins. Roll again.", "Even-steven. Again.",
];
// flavour for well-known countries: one extra line each for drop / last
export const SPEC = {
  USA: { drop: ["Big country, big fuse.", "I will handle this. Loudly."], last: ["Do not tell the eagle."] },
  GBR: { drop: ["Shall we form an orderly queue?", "Tea first, then bomb."], last: ["Stiff upper lip. Mostly stiff."] },
  FRA: { drop: ["Non. Non. Non.", "It smells like a baguette. Why?"], last: ["C'est la vie."] },
  DEU: { drop: ["Efficiency says throw it.", "I have a form for this."], last: ["On time, at least."] },
  JPN: { drop: ["Is this a robot? No? Hm."], last: ["I did my best."] },
  ITA: { drop: ["Mamma mia!", "Is it a pizza? It is not a pizza."], last: ["Tell my pasta I love it."] },
  CAN: { drop: ["Sorry! Sorry about the bomb!", "Would you like a bomb? Sorry."], last: ["Sorry, everyone."] },
  AUS: { drop: ["Not a big bomb. Not a small one.", "Is it venomous?"], last: ["No worries. Okay, some worries."] },
  CHE: { drop: ["We remain neutral. About bombs too.", "I will hold it and look expensive."], last: ["Please hold my watch."] },
  ISL: { drop: ["Where I come from this is a Tuesday.", "It is a bit chilly for a bomb."], last: ["Cold. Not scared."] },
  VAT: { drop: ["Bless this mess.", "I will pray about it."], last: ["Amen. And goodbye."] },
  LUX: { drop: ["Small but heavy.", "I am tiny. Choose someone else."], last: ["Small country, big drama."] },
  LIE: { drop: ["I am small. Aim better."], last: ["Tell the cows I tried."] },
  MCO: { drop: ["I will pay someone to hold it."], last: ["At least I look good."] },
  SGP: { drop: ["I will fine whoever threw this."], last: ["Neat and tidy, as ever."] },
  NPL: { drop: ["It is not even my shape."], last: ["Pennants do not explode well."] },
  RUS: { drop: ["Cold. I am used to this."], last: ["It was big while it lasted."] },
  CHN: { drop: ["A lot of me to hit.", "Okay. Let us be strategic."], last: ["I contained multitudes."] },
  IND: { drop: ["I have so many neighbours. Perfect."], last: ["I will be back with snacks."] },
  BRA: { drop: ["Is it carnival? It is a bomb."], last: ["Tell the football I am sorry."] },
  TUR: { drop: ["I am between everyone. Great."], last: ["I held the middle until the end."] },
  EGY: { drop: ["I have seen older things than this."], last: ["Ancient. And now toast."] },
  GRC: { drop: ["I invented this game. Probably."], last: ["Tragic. Dramatic. Greek."] },
  NOR: { drop: ["I will throw it into a fjord."], last: ["It was a deep experience."] },
  NLD: { drop: ["I will dyke this one off."], last: ["I stayed dry for too long."] },
  POL: { drop: ["Not again, I say. Again."], last: ["I have been through worse."] },
  ESP: { drop: ["Siesta first, then bomb."], last: ["Hasta luego, everyone."] },
  MEX: { drop: ["Is it spicy? It is spicy."], last: ["Adios, amigos."] },
  ARG: { drop: ["Is it football? I will take it."], last: ["I regret nothing. Almost."] },
  ZAF: { drop: ["I have a country inside me. Aim carefully."], last: ["Tell Lesotho I tried."] },
  LSO: { drop: ["Do not throw it. I am surrounded."], last: ["Surrounded to the very end."] },
  PRK: { drop: ["I did not see anything."], last: ["No comment."] },
  KOR: { drop: ["Fast. I need to be fast."], last: ["Finished in record time."] },
  UKR: { drop: ["I am not afraid of a bomb."], last: ["I held it with dignity."] },
  SOM: { drop: ["Somalia has a new hat."] },
  IRL: { drop: ["Is this the luck of the Irish?"], last: ["Top of the morning. And the bang."] },
  NZL: { drop: ["Is it a kiwi? No. It is a bomb."], last: ["Sweet as. Not sweet."] },
  SWE: { drop: ["I will build it a flat-pack home."], last: ["I could not find the instructions."] },
  DNK: { drop: ["I will hand it a brick and walk away."], last: ["Hygge. Then smoke."] },
  FIN: { drop: ["I will take it to the sauna."], last: ["It was a hot one."] },
  PRT: { drop: ["I will hold it. Saudade."], last: ["I regret nothing. Saudade."] },
  IDN: { drop: ["I have so many islands to hide it on."], last: ["Please keep my islands."] },
  PHL: { drop: ["My islands are my plan."], last: ["Take care of my islands."] },
  NGA: { drop: ["Jollof first. Then bomb."], last: ["Tell the jollof I loved it."] },
  KEN: { drop: ["Hakuna... no. Not this."], last: ["I ran my best race."] },
  ETH: { drop: ["I am older than this bomb."], last: ["I was around a long time."] },
  BEL: { drop: ["I will hold it. With waffles."], last: ["Tell the waffles I tried."] },
  AUT: { drop: ["Waltz it out of here."], last: ["Final bow. Now."] },
  THA: { drop: ["I will smile and throw it."], last: ["I smiled the whole time."] },
  VNM: { drop: ["Oh. Is that a bomb?"], last: ["I was a good motorbike."] },
  NPK: {},
};
