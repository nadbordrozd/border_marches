/**
 * The words of the 48 named heroes (bead bzc.296): the name of each one's
 * special (its specialty, RULES_V2 3.7) and a short life story. The rules
 * of a special are in src/data/classes.ts; its rules text comes from
 * `specialtyText` (src/core/game/effects.ts).
 *
 * A bio is one paragraph of 45 to 75 words: who the hero is, one thing that
 * happened, and why the special is theirs. Names and looks follow the
 * faction documents' section 8 and art/sets/named-heroes/recipes.json.
 */
export interface HeroLore {
  /** Name of the hero's special, unique among all heroes. */
  special: string;
  /** One paragraph of flavour. */
  bio: string;
}

export const HERO_LORE: Readonly<Record<string, HeroLore>> = {
  // ------------------------------------------------------------- The Realm
  cuthbert: {
    special: "Back in the Saddle",
    bio: "Fourteen horses have thrown Sir Cuthbert, including one made of wood. He bears them no ill will and sends each a turnip at midwinter. After the Oathmere tournament, where he won the joust on foot by walking under the other fellow's lance, young knights began asking him for lessons. He teaches them everything he did wrong, which takes a fortnight, and they stay on.",
  },
  wat: {
    special: "Long Shot",
    bio: "The sheriff offered a purse to whoever could hit the miller's weathercock. Wat Greenhood did it from the next village, then walked over to apologise to the miller, who turned out to be his cousin. The purse went on cider for the whole company of bowmen. They go wherever he goes now, partly for the shooting tips and partly in case he wins another.",
  },
  ysolde: {
    special: "Eyes on Me",
    bio: "Dame Ysolde introduces herself to armies by riding out alone and asking who is in charge. Whoever answers gets a very polite challenge. The Black Baron of Hob Fen hid in a barrel to avoid his; she waited beside it for two days, polishing her lance and describing her lunch, until he came out and lost. It is hard to look at anybody else while she is talking.",
  },
  aldous: {
    special: "Roll Call",
    bio: "At Saltby bridge Captain Ferrow went back across four times under goblin fire, because his count kept coming out one short. The missing man was a cook, asleep in a cart. Ferrow lost an eye on the third trip and has never mentioned it to the cook, who found out anyway and takes great care over his porridge. Every evening the captain counts them all again, by name.",
  },
  wilhelmina: {
    special: "Good as New",
    bio: "The abbey kept bees, and the bees kept the abbess busy, so she learned to cure stings first and sword cuts afterwards. When the Realm made landfall she had the infirmary open before the dust came down. Soldiers leave with a jar of honey and firm orders to wear a vest. The same three sergeants keep getting hurt, always just before supper.",
  },
  tobias: {
    special: "Fair Copy",
    bio: "Asked to copy out one royal proclamation, Tobias Quill produced twelve, each with the same ink blot in the same place. The blot had been copied too. The Queen's printers begged him for the trick; he blushed, knocked over the inkwell and was promoted for the spill. Give him one blessing and a row of squires holding hands, and he will see that everybody gets it.",
  },
  rosamund: {
    special: "Still Waters",
    bio: "The lake came with her. It was the first thing the Realm noticed on landing: a small round mere in the middle of the parade ground, and a lady standing in it, asking if anyone had lost a sword. She lends them out these days, with a form to sign. Rosamund walks through marsh in silk shoes that stay dry, and whatever she draws from the mere is back by morning.",
  },
  maud: {
    special: "Every Last Penny",
    bio: "Three villages, one mill, sixty pigs and a duke who owed for all of them: that was Maud Pennywise's round as reeve, and she collected in full. The duke paid the last of it in chickens, from inside a wardrobe that she had already valued. Magic came later, in a book she accepted in place of two shillings. She is going through the Realm's accounts at present and keeps finding a bit more.",
  },
  // ---------------------------------------------------------- The Restless
  mortimer: {
    special: "Never Lie Down",
    bio: "Sir Mortimer was told to hold the chapel door until relieved. That was a hundred and ninety years ago. The chapel has gone, and so has most of Sir Mortimer, but he brought the door, and a spider who has the helmet on a long lease. Skeletons regard him as proof of what can be done with good posture and no knees, and stand up straighter when he looks along the line.",
  },
  agatha: {
    special: "The Guest List",
    bio: "The Dowager Countess gave the last great ball before the landfall and considers it to be still going on. Her guests, who cannot come in anywhere unless invited, are careful to stay on good terms with her. A young count who yawned during the quadrille was struck off and spent the winter on a window ledge, as a bat. The others dance beautifully, and fight the way they dance.",
  },
  bartholomew: {
    special: "Up You Get",
    bio: "By his own account Colonel Dust has been killed in nine battles, two of them on the winning side. He dines out on the stories, although the dinner falls straight through. His favourite concerns Muttering Ridge, where he was shot, trampled and buried before lunch, and led the afternoon charge with a borrowed arm. Soldiers who would rather stay down find him standing over them, looking at his watch.",
  },
  jeb: {
    special: "Deep Digging",
    bio: "You would be surprised what people leave down there. Old Jeb has dug up a tea service, a bishop, a second, smaller bishop, and a violet stone that hums when it rains. He wears the stone and gets on well with both bishops. He dug his own plot too, years ahead, on a slope with a pleasant view, and got so interested in what was under it that he missed the funeral.",
  },
  graves: {
    special: "Forwarding Address",
    bio: "Graves and Daughter, Funeral Directors: no job too small, deposits not returned. There is no daughter, but Mr Graves felt the sign looked lonely. His finest hour was the burial of Lord Hask, who sat up halfway through and complained of a chill. Mr Graves apologised, thanked him for his patience, and had the chill moved to the gentleman in the next plot, who had not been using his.",
  },
  ophelia: {
    special: "Anybody There?",
    bio: "Madame Veil holds seances on Tuesdays and Fridays, two coppers a head, and the table rattles because there is somebody under it. He is dead, so she feels this is fair. To amuse a client she put her usual question to an empty battlefield, and a whole regiment answered at once and wanted to know the way home. She is seeing to that. In the meantime she finds them a little light work.",
  },
  ignatius: {
    special: "Quiet, Please",
    bio: "Doctor Crane's ward held thirty beds and you could hear a moth land. He had cured coughing there by looking at it. When a siege broke out beneath the windows he went down in his slippers, spoke to the captain of the crossbows for perhaps a minute, and returned to his rounds. The crossbows were not heard again that week. His patients all died in the end, without making a fuss.",
  },
  hester: {
    special: "A Good Cry",
    bio: "Five husbands, all of them missed. The widow Blackwood mourned each one from the top of the house, in all weathers, and ships far out at sea set their course by it. The Banshees came first to complain and stayed to learn how she held the high notes. The little ghost is her third, who enjoys an outing. Bring a handkerchief and do not, whatever she offers you, become the sixth.",
  },
  // ------------------------------------------------------------- The Horde
  grukk: {
    special: "One Big Litter",
    bio: "Count them if you like. Grukk stopped at fifty-one, which is as high as goblins go, and there were more behind. He was the smallest of a litter of thirty and bit his way to the breakfast pot, where it struck him that twenty-nine brothers and sisters would make a very good army if they could all be pointed the same way. It took a week and most of a sheep.",
  },
  olga: {
    special: "Best of Three",
    bio: "Olga works iron cold because she can't see what the fire adds. Ogres walk for days to arm-wrestle her; the loser joins up and the winner gets a cake, and she has not had to bake yet. An ogre called Thud asked for best of three. She broke the table, then the spare table, then helped him carry the pieces home. Thud carries her banner in battle, with the other arm.",
  },
  skarn: {
    special: "Outside Voice",
    bio: "Skarn used to have a whisper. It was tried out at the siege of Pottle Keep, to tell the scouts to be quiet, and it brought down the gatehouse. After that they gave him the megaphone and stood further off. At the word HEAVE, goblins have been known to leave the ground unaided, and some who were merely passing came down in somebody else's battle, quite pleased, asking which side they were on.",
  },
  nix: {
    special: "Loose Change",
    bio: "Shake hands with Nix, then check for your rings, your buttons and, in one case, a small dog. The dog came back by itself and brought a candlestick. In Nix's view all gold is lost property, and somebody has to look after it, at least until the next card game. The Horde put its best thief in charge of the treasury on the theory that no other thief would stand a chance.",
  },
  squall: {
    special: "The Bad Knee",
    bio: "Rain is the left knee, hail is the right, and when both go at once the goblins of Mudgate take in the washing and the roof. Old Mother Squall has been struck by lightning twenty times and talks about it the way other grandmothers talk about visitors. The last bolt found her out and waited on the step. She picks a cloud, slaps the knee, and moves upwind of whatever you were doing.",
  },
  zizzik: {
    special: "Don't Touch That",
    bio: "There is a sign on Zizzik's door that says DON'T TOUCH THAT, and it means the door. Zizzik wired it up to see if it could be done. Things that burn, buzz or are about to go off are a terrible temptation: one poke with a whisker and they are not about to any longer. So far this has cost the Horde two bridges, one of them while Zizzik was crossing it.",
  },
  snagga: {
    special: "Strong Tea",
    bio: "One kettle is for tea, one is for soup, and the third has not been opened since the day it answered back. Snagga wears all three on the boil so that nobody has to wait. Before a fight she pours for the runts at the back, who get the strongest cup because they need it most. A goblin named Spit drank his in one gulp, ran through a palisade and came round asking for biscuits.",
  },
  pim: {
    special: "Short Fuse",
    bio: "Pim's eyebrows have grown back. The rest of the club, who all stood too near, are waiting for theirs. The club has one rule, which is to throw it when Pim says throw, and one song, with a gap where the bang goes. Pim made a first bomb at six, as a birthday present for an aunt who lived by herself on a hill. She lives by herself in a very pleasant valley now.",
  },
  // ----------------------------------------------------- The Candy Kingdom
  kernel: {
    special: "Not Yet",
    bio: "An army of mice came for the royal cake, up the tablecloth and over the rim of the plate. Captain Crackwell, then a very junior nutcracker, told the Peppermint Archers to hold their arrows until the mice reached the icing. The mice reached it, and there they stayed. WHY HURRY A MOUSE is stitched on the company flag. He has had himself painted beside that cake eight times.",
  },
  brittle: {
    special: "Bear Hug",
    bio: "There was a bear in the toy box, red, chewy and afraid of the dark, and it was Brittle's turn on watch. She sat up with it and told it a story in which the bear wins. By the last page the lid was full of bears. They have grown a good deal and are under the impression that they are very brave, because she told them so. The first one rides on her shoulder.",
  },
  walnut: {
    special: "Hard Nut",
    bio: "The Major has met two things he could not crack: a cannonball, which he returned with a dent in it, and a riddle. At the wedding of the Sugarplum Duke he went through eight hundred walnuts without a pause for breath, and guests at his end of the table ate under umbrellas. Those who serve with him learn to stand close, mind the shells and all bite at the same moment.",
  },
  humbug: {
    special: "Petty Cash",
    bio: "Corporal Humbug does not like singing, visitors, ribbons, the colour pink or being striped. Asked to sign for the regiment's birthday money, he said it was far too much. Then he found where the rest of it was going: a generous sergeant, a hole in a stocking, somebody leaving fudge out for strays. All that has stopped. He bites every coin twice, first to test it and then so that it knows.",
  },
  praline: {
    special: "Fashionably Late",
    bio: "Invitations from Madame Praline say four o'clock, as they must in a kingdom where it is never anything else. The soup follows when it follows. A general who had meant to attack at dawn was discovered well into the next week with his napkin on, starting a third dessert, and he wrote her a lovely letter from the dungeon. She rings a little bell when people may begin.",
  },
  treacle: {
    special: "Slow Pour",
    bio: "The ladle was full when the Kingdom landed, and the first drop has yet to reach the floor. Old Mother Treacle does not see what all the rushing is about. A troop of wolf riders came charging through her kitchen on a washing day. She scolded them one at a time as they went by, wiped every nose, wolves included, and had the kettle on before the leader got as far as the pantry.",
  },
  fondant: {
    special: "Five More Minutes",
    bio: "If you ask Auntie Fondant nicely, she puts the egg timer back. It has been round the same three minutes so often that the numbers have worn off, and the eggs are always soft. Her nephews grew up believing that every day has an extra bit at the end, for anything left unfinished. March with her and you get over one more hill than you had any right to, with cake at the top.",
  },
  gingersnap: {
    special: "Family Recipe",
    bio: "The secret is a pinch of pepper, and to leave the oven door open. Granny Gingersnap's first batch ran straight out of the kitchen, twice round the wood and home again, because she had forgotten to tell them they were biscuits. She knits a scarf for every one and knows them apart by their buttons. The local fox tried a clever trick with a river. He carries her shopping.",
  },
  // --------------------------------------------------------- The Deepforge
  brakka: {
    special: "Spare Bolts",
    bio: "Look closely at the beard and you will find six hex nuts and the main bearing of a Steam Tank named Duchess. Thane Brakka picks them up behind the column and puts them where they cannot get lost. In the Kettlehold Derby he drove Duchess through a wall, a brass band and the finishing line, in that order, and had her mended out of his beard before the tuba stopped.",
  },
  gristle: {
    special: "Squint and Squeeze",
    bio: "The pot was on the stove when the alarm went, and Gristle put it on his head with the stew in it. He held the east tunnel for seven hours like that, smelling of onions, and hit everything he could see with the eye that had no gravy in it. He kept the pot, and the habit of shutting one eye. Recruits are taught both, and there is a waiting list for saucepans.",
  },
  hilde: {
    special: "Horns Down",
    bio: "Captain Ironkettle's helmet has a ram's horns on it because the ram lost. They had met on a mountain path too narrow for two, and she was carrying a boiler. Dwarves who saw it speak of a pause, then a noise like a dinner gong, then the ram, bareheaded, going home by another way. Her advice on most subjects is to point at it, tuck your chin in and go.",
  },
  dunstan: {
    special: "Rich Seam",
    bio: "Foreman Coalbright talks to the rock and laughs at what it says. Down Number Six shaft he stopped the whole crew for a joke only he could hear, and while they stood about waiting for him to finish, the roof came down where they should have been. The crew have laughed along ever since, to be on the safe side. The rock seems to like the company, and it always sends him home with something.",
  },
  mags: {
    special: "Live Wire",
    bio: "Mags Sparkwrench holds patents on the electric hat, the electric ladder and, after the business with the ladder, the rubber boot. The guild hall let her demonstrate all three on the same evening. The hall has a smart new roof and a brass plaque asking visitors to touch the railing before the door. She greets everybody with a handshake, and has noticed that generals prefer to wave.",
  },
  silas: {
    special: "Easy Terms",
    bio: "Read the small print. Silas Ledgerby wrote it, in a hand so fine that people take it for a decorative border. On a Monday he lent a wounded regiment its health back, with no questions asked, and on the Thursday he was waiting at the bottom of the hill, at a small folding table, with the pen already dipped. He never bears a grudge. He writes it down, in green, at four percent.",
  },
  valvina: {
    special: "Warm Boilers",
    bio: "Auntie Valvina is up at five to light the boilers, pat them and ask how they slept. The engineers used to smile at this. Then came the great frost, when every engine on the line was stone cold except hers, which had been put to bed with a blanket and a hot brick. She towed the other thirty home with a casserole on the firebox lid. The engineers have taken up knitting.",
  },
  nell: {
    special: "Stand Well Back",
    bio: "Her school report said that Nell was bright, and that the rest of the school had been too, briefly. She was given a mortar to keep her out of trouble. With it she put out a chimney fire from across the valley, by removing the chimney, and the grateful owner asked to be told next time. So she bought a warning flag. She waves it with whichever hand is not lighting the fuse.",
  },
  // -------------------------------------------------------- The Lost World
  grok: {
    special: "One of the Herd",
    bio: "Grok was brought up by a Triceratops called Mother, who had mistaken him for an egg. He could charge before he could walk. The horn round his neck is one of hers, and he goes quiet if you ask about it, which for Grok means that birds stay in the trees. Other chiefs drive the big beasts with sticks. He puts his head down, bellows and sets off, and the family falls in behind.",
  },
  mogra: {
    special: "Clever Girls",
    bio: "Seven raptors hunted Mogra for three days through the fern gullies, and on the fourth morning she dropped out of a tree behind them and said boo. There was an embarrassed silence. They have hunted together from that day on, taking turns in front, and she has picked up their habit of tapping one toe while she thinks. She does not trust a clearing that looks empty, having once been what was in it.",
  },
  ula: {
    special: "Everybody Run",
    bio: "Big Mama Ula laughs before she hits things, and the laugh gets there first. Eleven children, forty grandchildren and a visiting tax collector were at the table on the day a T-Rex put its head through the wall. She picked up a spoon and asked who was hungry, and the family rose as one and went for it. The tax collector went too. His report was one word long, and mostly vowels.",
  },
  tusk: {
    special: "Sticks and Stones",
    bio: "Old Tusk invented the wheel, looked at it for a while and went back to his axe. He says there is little wrong with the world that a decent stick can't reach. Each morning he goes for a short walk with empty hands and comes home dragging a tree or a boulder, and tells you all about where it was. The hut he is building has reached its ninth floor. He lives underneath.",
  },
  ysra: {
    special: "Ask Nicely",
    bio: "Speak up, people tell her, and the plants lean in instead. When Ysra was four she asked a bramble to move aside, and it did, and then it followed her home and had to be given a bed. What she says to a nettle patch is between her and the nettles. It is short and it ends with please. Three hunters who laughed at it took all their meals standing up for a week.",
  },
  dura: {
    special: "Walk It Off",
    bio: "Granny Dura shakes a rattle at you and thumps you on the back, and she won't say which of the two does the work. A Caveman was brought to her flat as a leaf, having been sat on by something large. She looked him over, told him he was only creased, and had him back at the front by noon with a small fern growing behind one ear. Complaining is allowed, but it costs extra.",
  },
  orla: {
    special: "Sing Along",
    bio: "There are nineteen verses to the one about the mammoth and the hornet, and Orla has never reached the twelfth without the audience joining in. Raptors do the harmonies. Guards sent to stop her tribe at the Gap of Ferns let them all go by, because they wanted to hear how it came out, and were found humming there at dusk. The bones round her neck click on the off beat.",
  },
  imra: {
    special: "Mind the Eggs",
    bio: "Imra has sat on more eggs than any bird in the valley. She hums, she turns them twice a night, and she holds strong opinions about draughts. When the Spitters hatch she is the first thing they see and the first thing they spit on, which a mother does not forget. She raises them to have nice manners and excellent aim. At supper they pass her the salt from across the river.",
  },
};
