-- Basic English grammar course: run in the Supabase SQL Editor, after teachers.sql.
--
-- It makes a new class called Basic English Grammar, with 12 weekly units
-- (a lesson, a quiz and homework in each) and a final review in week 13.
-- The first unit is due in the week that starts next Monday.
--
-- The class belongs to the first owner and has no students, so nobody sees the
-- work until you add students on the app's Classes and teachers page. You can
-- change the teacher there too.
--
-- Running it again does nothing while the class exists.

with new_class as (
  insert into public.classes (name, teacher_id)
  select 'Basic English Grammar', (
    select t.user_id from public.teachers t join auth.users u on u.id = t.user_id
    where t.is_owner order by u.created_at limit 1
  )
  where not exists (select 1 from public.classes where name = 'Basic English Grammar')
  returning id
),
course (week, day, kind, topic, title, content) as (values
  (1, 1, 'lesson', 'Sentences', '1. What is a sentence?', '{"steps": [
    "A sentence is a group of words that makes complete sense. “The dog is sleeping.” is a sentence.",
    "“The dog” is not a sentence. It does not tell us what the dog is doing.",
    "Every sentence starts with a capital letter. “My name is Ravi.”",
    "A telling sentence ends with a full stop. “I like mangoes.”",
    "An asking sentence ends with a question mark. “Where is my bag?”",
    "A sentence that shows a strong feeling ends with an exclamation mark. “What a big elephant!”",
    "Names of people, places, days and months start with a capital letter too. “Meena lives in Chennai.”",
    "Your turn. Say one sentence about your school. Where does the capital letter go? How does it end?"
  ]}'),
  (1, 3, 'quiz', 'Sentences', '1. Sentences quiz', '{"questions": [
    {"prompt": "Which one is a complete sentence?", "options": ["Drinking milk.", "The cat is drinking milk.", "The black cat."], "answer": "The cat is drinking milk.", "why": "It tells us who, and what they are doing."},
    {"prompt": "How does every sentence start?", "options": ["With a comma", "With a capital letter", "With a full stop"], "answer": "With a capital letter", "why": "The first letter of a sentence is always a capital."},
    {"prompt": "What goes at the end of this sentence? “Where do you live”", "options": ["A full stop", "A comma", "A question mark"], "answer": "A question mark", "why": "It asks something, so it needs a question mark."},
    {"prompt": "What goes at the end of this sentence? “I have two brothers”", "options": ["A comma", "A full stop", "A question mark"], "answer": "A full stop", "why": "It tells us something, so it ends with a full stop."},
    {"prompt": "Which word needs a capital letter? “We went to delhi by train.”", "options": ["went", "delhi", "train"], "answer": "delhi", "why": "Delhi is the name of a place."},
    {"prompt": "Which word needs a capital letter? “My birthday is in june.”", "options": ["birthday", "is", "june"], "answer": "june", "why": "June is the name of a month."},
    {"prompt": "Put these words in order: plays, Ravi, cricket", "options": ["Ravi plays cricket.", "Cricket Ravi plays.", "Plays cricket Ravi."], "answer": "Ravi plays cricket.", "why": "First say who, then what they do."},
    {"prompt": "Which one is an asking sentence?", "options": ["It is raining.", "The rain is heavy.", "Is it raining?"], "answer": "Is it raining?", "why": "It asks something, and it ends with a question mark."}
  ]}'),
  (1, 5, 'homework', 'Sentences', '1. Five sentences about my family', '{"instructions": "Write five sentences about your family. Start each one with a capital letter. Use the right mark at the end. Make one of them an asking sentence."}'),
  (2, 1, 'lesson', 'Nouns', '2. Nouns are naming words', '{"steps": [
    "A noun is a naming word. It names a person, a place, an animal or a thing.",
    "People: teacher, mother, doctor, Ravi.",
    "Places: school, park, kitchen, Chennai.",
    "Animals and things: cat, parrot, pencil, ball.",
    "Common nouns are names that many things share: boy, city, river. They start with a small letter.",
    "Proper nouns are special names for one person or place: Arun, Madurai, India. They always start with a capital letter.",
    "Your turn. Look around you and say five nouns. Is any of them a proper noun?"
  ]}'),
  (2, 3, 'quiz', 'Nouns', '2. Nouns quiz', '{"questions": [
    {"prompt": "What is a noun?", "options": ["A describing word", "An action word", "A naming word"], "answer": "A naming word", "why": "A noun names a person, a place, an animal or a thing."},
    {"prompt": "Which word is a noun? “The baby is crying.”", "options": ["is", "crying", "baby"], "answer": "baby", "why": "Baby names a person."},
    {"prompt": "Which noun names a place?", "options": ["teacher", "pencil", "school"], "answer": "school", "why": "A school is a place. A teacher is a person and a pencil is a thing."},
    {"prompt": "Which noun names an animal?", "options": ["parrot", "table", "doctor"], "answer": "parrot", "why": "A parrot is a bird, and birds are animals."},
    {"prompt": "Which one is a proper noun?", "options": ["country", "city", "India"], "answer": "India", "why": "India is the special name of one country."},
    {"prompt": "Which one is a common noun?", "options": ["Monday", "Meena", "river"], "answer": "river", "why": "River is a name that many rivers share."},
    {"prompt": "How many nouns are in this sentence? “The boy has a ball.”", "options": ["2", "3", "1"], "answer": "2", "why": "The nouns are boy and ball."},
    {"prompt": "Type the noun in this sentence. “The bird sings sweetly.”", "answer": "bird", "why": "Bird names an animal."}
  ]}'),
  (2, 5, 'homework', 'Nouns', '2. My noun table', '{"instructions": "Draw a table with four boxes: people, places, animals and things. Write four nouns in each box. Then write two proper nouns under the table."}'),
  (3, 1, 'lesson', 'One and many', '3. One and many', '{"steps": [
    "Singular means one. Plural means more than one. One book, two books.",
    "For most nouns, add s. Cat becomes cats. Pen becomes pens.",
    "When a noun ends in s, x, sh or ch, add es. Bus becomes buses. Box becomes boxes.",
    "When a noun ends in y after a letter like b or t, change y to ies. Baby becomes babies.",
    "When there is a, e, o or u before the y, just add s. Toy becomes toys.",
    "Some nouns change f to ves. Leaf becomes leaves. Knife becomes knives.",
    "Some nouns have a special plural. Child becomes children, man becomes men, tooth becomes teeth, and mouse becomes mice.",
    "A few nouns do not change at all. One sheep, ten sheep.",
    "Your turn. What do you call more than one box? More than one child?"
  ]}'),
  (3, 3, 'quiz', 'One and many', '3. One and many quiz', '{"questions": [
    {"prompt": "Type the word for more than one “book”.", "answer": "books", "why": "For most nouns, just add s."},
    {"prompt": "One box, two ____", "options": ["boxs", "boxies", "boxes"], "answer": "boxes", "why": "Box ends in x, so add es."},
    {"prompt": "One baby, two ____", "options": ["babies", "babys", "babyes"], "answer": "babies", "why": "Change the y to ies."},
    {"prompt": "One leaf, many ____", "options": ["leafs", "leaves", "leafes"], "answer": "leaves", "why": "Change the f to ves."},
    {"prompt": "One toy, three ____", "options": ["toies", "toyes", "toys"], "answer": "toys", "why": "There is an o before the y, so just add s."},
    {"prompt": "One tooth, many ____", "options": ["teeths", "teeth", "tooths"], "answer": "teeth", "why": "Tooth has a special plural."},
    {"prompt": "One sheep, ten ____", "options": ["sheeps", "sheep", "sheepes"], "answer": "sheep", "why": "Sheep stays the same."},
    {"prompt": "Type the word for more than one “child”.", "answer": "children", "why": "Child has a special plural."}
  ]}'),
  (3, 5, 'homework', 'One and many', '3. Make them many', '{"instructions": "Write the plural of these words: cat, bus, lady, knife, boy, man, foot, mouse, brush, apple. Then use three of the plurals in sentences of your own."}'),
  (4, 1, 'lesson', 'Pronouns', '4. Pronouns take the place of nouns', '{"steps": [
    "A pronoun is a short word we use in place of a noun.",
    "“Ravi is kind. Ravi helps me.” We say Ravi two times. “Ravi is kind. He helps me.” This sounds better.",
    "Use he for a boy or a man. Use she for a girl or a woman. Use it for a thing or an animal.",
    "Use I for yourself. Use you for the person you are talking to.",
    "Use we for yourself and others. Use they for other people, animals or things.",
    "After an action word, use me, him, her, it, us, you or them. “Call me.” “I can see them.”",
    "Your turn. Change the name to a pronoun: “My sister Meena is singing. Meena is happy.”"
  ]}'),
  (4, 3, 'quiz', 'Pronouns', '4. Pronouns quiz', '{"questions": [
    {"prompt": "What does a pronoun take the place of?", "options": ["A full stop", "A noun", "An action word"], "answer": "A noun", "why": "We use a pronoun so we do not say the same noun again."},
    {"prompt": "“Ravi is my brother. ____ is ten years old.”", "options": ["She", "He", "They"], "answer": "He", "why": "Ravi is a brother, so we use he."},
    {"prompt": "“Meena is my sister. ____ likes to sing.”", "options": ["She", "They", "He"], "answer": "She", "why": "Meena is a sister, so we use she."},
    {"prompt": "“This is my new bag. ____ is blue.”", "options": ["It", "We", "They"], "answer": "It", "why": "A bag is one thing, so we use it."},
    {"prompt": "“Arun and I are friends. ____ go to the same school.”", "options": ["We", "They", "He"], "answer": "We", "why": "Use we for yourself and others."},
    {"prompt": "“The girls are playing. ____ are happy.”", "options": ["They", "It", "She"], "answer": "They", "why": "There is more than one girl, so we use they."},
    {"prompt": "“This is my mother. I love ____.”", "options": ["she", "him", "her"], "answer": "her", "why": "After an action word, she becomes her."},
    {"prompt": "Which word is a pronoun? “They are eating lunch.”", "options": ["eating", "They", "lunch"], "answer": "They", "why": "They takes the place of people’s names."}
  ]}'),
  (4, 5, 'homework', 'Pronouns', '4. My friend', '{"instructions": "Write five sentences about a friend. Use the friend’s name only in the first sentence. Use pronouns in the other four, and draw a line under each pronoun."}'),
  (5, 1, 'lesson', 'Adjectives', '5. Adjectives are describing words', '{"steps": [
    "An adjective is a describing word. It tells us more about a noun.",
    "It can tell us the colour or the size. “A red kite.” “A big house.”",
    "It can tell us how something feels, tastes or looks. “A soft pillow.” “A sweet mango.”",
    "It can tell us how many. “Five pencils.” “Many birds.”",
    "To compare two things, we often add er. “Ravi is taller than Arun.”",
    "To compare three or more things, we often add est. “Meena is the tallest girl in the class.”",
    "Your turn. Say three adjectives about a banana."
  ]}'),
  (5, 3, 'quiz', 'Adjectives', '5. Adjectives quiz', '{"questions": [
    {"prompt": "What does an adjective do?", "options": ["It ends a sentence", "It joins two sentences", "It tells us more about a noun"], "answer": "It tells us more about a noun", "why": "An adjective is a describing word."},
    {"prompt": "Which word is an adjective? “The red kite is flying.”", "options": ["red", "kite", "flying"], "answer": "red", "why": "Red tells us the colour of the kite."},
    {"prompt": "“An elephant is a ____ animal.”", "options": ["big", "thin", "tiny"], "answer": "big", "why": "Big tells us the size of an elephant."},
    {"prompt": "“Sugar is ____.”", "options": ["loud", "sweet", "sour"], "answer": "sweet", "why": "Sweet tells us how sugar tastes."},
    {"prompt": "Which word tells us how many? “I have five pencils.”", "options": ["pencils", "have", "five"], "answer": "five", "why": "Number words can be adjectives too."},
    {"prompt": "“Ravi is tall. Arun is ____ than Ravi.”", "options": ["tallest", "tall", "taller"], "answer": "taller", "why": "We are comparing two people, so add er."},
    {"prompt": "“Mount Everest is the ____ mountain in the world.”", "options": ["high", "higher", "highest"], "answer": "highest", "why": "We are comparing all the mountains, so add est."},
    {"prompt": "“Ice is not hot. It is ____.” Type the missing word.", "answer": "cold", "why": "Cold is the opposite of hot."}
  ]}'),
  (5, 5, 'homework', 'Adjectives', '5. Describe my favourite food', '{"instructions": "Draw your favourite food. Write five sentences about it. Use at least five adjectives, such as its colour, its size and its taste. Draw a line under each adjective."}'),
  (6, 1, 'lesson', 'Verbs', '6. Verbs are action words', '{"steps": [
    "A verb is an action word. It tells us what someone or something does.",
    "Run, eat, read, jump, sing and sleep are all verbs.",
    "“The boy kicks the ball.” The verb is kicks. It tells us what the boy does.",
    "Some verbs do not show an action. Am, is, are, has and have are verbs too. “Meena is happy.”",
    "Every sentence needs a verb. “The dog the bone” has no verb. “The dog eats the bone” is correct.",
    "Your turn. Say three verbs for things you do every morning."
  ]}'),
  (6, 3, 'quiz', 'Verbs', '6. Verbs quiz', '{"questions": [
    {"prompt": "What is a verb?", "options": ["A describing word", "An action word", "A naming word"], "answer": "An action word", "why": "Most verbs tell us what someone does."},
    {"prompt": "Which word is the verb? “The boy kicks the ball.”", "options": ["boy", "kicks", "ball"], "answer": "kicks", "why": "Kicks tells us what the boy does."},
    {"prompt": "Which one is a verb?", "options": ["jump", "table", "happy"], "answer": "jump", "why": "Jump is something you do."},
    {"prompt": "“Birds ____ in the sky.”", "options": ["fly", "read", "swim"], "answer": "fly", "why": "Birds use their wings to fly."},
    {"prompt": "“We ____ with our eyes.”", "options": ["see", "hear", "smell"], "answer": "see", "why": "We see with our eyes and hear with our ears."},
    {"prompt": "Which word is the verb? “Meena is happy.”", "options": ["is", "Meena", "happy"], "answer": "is", "why": "Is does not show an action, but it is a verb."},
    {"prompt": "Which sentence is correct?", "options": ["The dog the bone.", "The dog bone.", "The dog eats the bone."], "answer": "The dog eats the bone.", "why": "Every sentence needs a verb. Here it is eats."},
    {"prompt": "Type the verb in this sentence. “Dogs bark loudly.”", "answer": "bark", "why": "Bark tells us what dogs do."}
  ]}'),
  (6, 5, 'homework', 'Verbs', '6. My day in verbs', '{"instructions": "Write six sentences about what you do in a day. Use a different verb in each one. Draw a line under each verb."}'),
  (7, 1, 'lesson', 'A, an and the', '7. When to use a, an and the', '{"steps": [
    "A, an and the are small words that come before nouns.",
    "Use a or an for one thing, when we do not say which one. “I saw a dog.”",
    "Use a before most sounds. A ball, a cat, a tree.",
    "Use an before the sounds a, e, i, o and u. An apple, an egg, an ice cream, an orange, an umbrella.",
    "Listen to the sound, not the letter. We say an hour, because the h is silent. We say a uniform, because it starts with the sound yoo.",
    "Use the when we know which one. “I saw a dog. The dog was brown.”",
    "Use the when there is only one. The sun, the moon, the sky.",
    "Your turn. Say a or an before these words: mango, elephant, book, onion."
  ]}'),
  (7, 3, 'quiz', 'A, an and the', '7. A, an and the quiz', '{"questions": [
    {"prompt": "“I ate ____ apple.” Choose a or an.", "options": ["a", "an"], "answer": "an", "why": "Apple starts with the sound a, so use an."},
    {"prompt": "“He is ____ doctor.” Choose a or an.", "options": ["a", "an"], "answer": "a", "why": "Doctor starts with the sound d, so use a."},
    {"prompt": "“She has ____ umbrella.” Choose a or an.", "options": ["a", "an"], "answer": "an", "why": "Umbrella starts with the sound u, so use an."},
    {"prompt": "“____ sun rises in the east.”", "options": ["An", "A", "The"], "answer": "The", "why": "There is only one sun, so use the."},
    {"prompt": "“I saw a cat. ____ cat was black.”", "options": ["The", "A", "An"], "answer": "The", "why": "Now we know which cat, so use the."},
    {"prompt": "“We waited for ____ hour.” Choose a or an.", "options": ["a", "an"], "answer": "an", "why": "The h is silent, so hour starts with the sound ow."},
    {"prompt": "“Arun wears ____ uniform.” Choose a or an.", "options": ["a", "an"], "answer": "a", "why": "Uniform starts with the sound yoo, so use a."},
    {"prompt": "Which one is correct?", "options": ["an orange", "a orange", "an banana"], "answer": "an orange", "why": "Orange starts with the sound o, so use an."}
  ]}'),
  (7, 5, 'homework', 'A, an and the', '7. What is in my kitchen?', '{"instructions": "Look in your kitchen. Write five things that need a and three things that need an. Then write two sentences that use the."}'),
  (8, 1, 'lesson', 'Am, is and are', '8. Am, is, are, was and were', '{"steps": [
    "Am, is and are tell us about now.",
    "Use am with I. “I am a student.”",
    "Use is with he, she, it, or one person or thing. “She is my sister.” “The bag is heavy.”",
    "Use are with you, we, they, or more than one. “They are playing.” “The boys are tall.”",
    "Was and were tell us about the past. Am and is become was. Are becomes were.",
    "“I was at home yesterday.” “We were at the park.”",
    "To say no, add not. “He is not at school.” “They are not ready.”",
    "Your turn. Finish these: I am. She is. They are."
  ]}'),
  (8, 3, 'quiz', 'Am, is and are', '8. Am, is and are quiz', '{"questions": [
    {"prompt": "“I ____ a student.”", "options": ["are", "is", "am"], "answer": "am", "why": "Use am with I."},
    {"prompt": "“She ____ my sister.”", "options": ["are", "is", "am"], "answer": "is", "why": "Use is with she."},
    {"prompt": "“They ____ playing in the park.”", "options": ["is", "are", "am"], "answer": "are", "why": "Use are with they."},
    {"prompt": "“You ____ my best friend.”", "options": ["am", "are", "is"], "answer": "are", "why": "Use are with you, even for one person."},
    {"prompt": "“Ravi and Meena ____ in the same class.”", "options": ["am", "is", "are"], "answer": "are", "why": "Ravi and Meena are two people, so use are."},
    {"prompt": "“It ____ very hot yesterday.”", "options": ["is", "were", "was"], "answer": "was", "why": "Yesterday is in the past. Use was with it."},
    {"prompt": "“We ____ at home last night.”", "options": ["were", "are", "was"], "answer": "were", "why": "Last night is in the past. Use were with we."},
    {"prompt": "Which sentence is correct?", "options": ["He am not at school.", "He is not at school.", "He are not at school."], "answer": "He is not at school.", "why": "Use is with he."}
  ]}'),
  (8, 5, 'homework', 'Am, is and are', '8. Now and yesterday', '{"instructions": "Write three sentences about today with am, is and are. Then write three sentences about yesterday with was and were."}'),
  (9, 1, 'lesson', 'Present tense', '9. Things we do every day', '{"steps": [
    "We use the simple present for things we do often, and for things that are always true.",
    "“I drink milk every morning.” “The sun rises in the east.”",
    "With I, you, we and they, the verb does not change. “I play.” “They play.”",
    "With he, she, it or one name, add s. “He plays.” “Meena sings.”",
    "Some verbs need es. “She goes.” “He watches.” “Arun washes his hands.”",
    "When a verb ends in y after a letter like l or r, change y to ies. Fly becomes flies. Cry becomes cries.",
    "Have becomes has. “I have a pen.” “She has a pen.”",
    "To say no, use do not or does not. “I do not like tea.” “He does not like tea.” After does not, the verb has no s.",
    "Your turn. Say what your mother or father does every morning."
  ]}'),
  (9, 3, 'quiz', 'Present tense', '9. Present tense quiz', '{"questions": [
    {"prompt": "“The sun ____ in the east.”", "options": ["rising", "rise", "rises"], "answer": "rises", "why": "The sun is one thing, so add s."},
    {"prompt": "“I ____ milk every morning.”", "options": ["drink", "drinking", "drinks"], "answer": "drink", "why": "With I, the verb does not change."},
    {"prompt": "“My brother ____ to school by bus.”", "options": ["going", "go", "goes"], "answer": "goes", "why": "My brother is one person. Go becomes goes."},
    {"prompt": "“They ____ cricket every Sunday.”", "options": ["play", "plays", "playing"], "answer": "play", "why": "With they, the verb does not change."},
    {"prompt": "“Meena ____ cartoons in the evening.”", "options": ["watches", "watch", "watchs"], "answer": "watches", "why": "Watch ends in ch, so add es."},
    {"prompt": "“A cow ____ four legs.”", "options": ["has", "having", "have"], "answer": "has", "why": "A cow is one animal, so have becomes has."},
    {"prompt": "“He ____ not like tea.”", "options": ["do", "are", "does"], "answer": "does", "why": "Use does not with he."},
    {"prompt": "“Birds fly. A bird ____.” Type the missing word.", "answer": "flies", "why": "Change the y to ies."}
  ]}'),
  (9, 5, 'homework', 'Present tense', '9. What my family does every day', '{"instructions": "Write six sentences about what people in your family do every day. Start two of them with I, and the others with he, she or a name. Check that you added s or es where you need it."}'),
  (10, 1, 'lesson', 'Past tense', '10. Things that already happened', '{"steps": [
    "We use the simple past for things that are finished. Yesterday, last week and last year are in the past.",
    "For most verbs, add ed. Play becomes played. Walk becomes walked.",
    "When a verb ends in e, just add d. Dance becomes danced.",
    "When a verb ends in y after a letter like r, change y to ied. Cry becomes cried.",
    "Some verbs change in a special way. Go becomes went. Eat becomes ate. See becomes saw.",
    "Here are three more. Come becomes came. Buy becomes bought. Have becomes had.",
    "To say no, use did not. The verb goes back to its first form. “I did not go.”",
    "Your turn. Say two things you did yesterday."
  ]}'),
  (10, 3, 'quiz', 'Past tense', '10. Past tense quiz', '{"questions": [
    {"prompt": "“Yesterday I ____ with my friends.”", "options": ["play", "plays", "played"], "answer": "played", "why": "Yesterday is in the past, so add ed."},
    {"prompt": "What is the past of “go”?", "options": ["goed", "gone", "went"], "answer": "went", "why": "Go changes in a special way. “I went home.”"},
    {"prompt": "“We ____ mangoes last night.”", "options": ["eat", "ate", "eated"], "answer": "ate", "why": "Eat becomes ate."},
    {"prompt": "What is the past of “cry”?", "options": ["cryd", "cryed", "cried"], "answer": "cried", "why": "Change the y to ied."},
    {"prompt": "“She ____ a new dress last week.”", "options": ["buy", "bought", "buyed"], "answer": "bought", "why": "Buy becomes bought."},
    {"prompt": "“He did not ____ to school yesterday.”", "options": ["come", "comes", "came"], "answer": "come", "why": "After did not, use the first form of the verb."},
    {"prompt": "Which word tells us about the past?", "options": ["tomorrow", "now", "yesterday"], "answer": "yesterday", "why": "Yesterday is the day before today."},
    {"prompt": "Type the past of “see”.", "answer": "saw", "why": "See becomes saw. “I saw a peacock.”"}
  ]}'),
  (10, 5, 'homework', 'Past tense', '10. What I did last Sunday', '{"instructions": "Write six sentences about what you did last Sunday. Use at least two verbs that end in ed and two special ones, such as went, ate or saw."}'),
  (11, 1, 'lesson', 'Prepositions', '11. Words that tell where and when', '{"steps": [
    "A preposition is a small word that tells us where something is, or when something happens.",
    "Where? In, on, under, behind and between. “The cat is under the table.”",
    "In means inside. “The books are in the bag.” On means touching the top or side. “The clock is on the wall.”",
    "Between means in the middle of two. “Arun sits between Ravi and Meena.”",
    "When? Use at for a time. “School starts at 9 o’clock.”",
    "Use on for a day. “We play on Sunday.” Use in for a month or a year. “My birthday is in May.”",
    "Your turn. Put a pencil on your book, then under it, then behind it. Say where it is each time."
  ]}'),
  (11, 3, 'quiz', 'Prepositions', '11. Prepositions quiz', '{"questions": [
    {"prompt": "“Fish live ____ water.”", "options": ["in", "at", "on"], "answer": "in", "why": "In means inside."},
    {"prompt": "“The clock is ____ the wall.”", "options": ["on", "in", "between"], "answer": "on", "why": "It is touching the side of the wall, so use on."},
    {"prompt": "“The boat goes ____ the bridge.”", "options": ["between", "in", "under"], "answer": "under", "why": "The bridge is above the boat."},
    {"prompt": "“Arun sits ____ Ravi and Meena.”", "options": ["between", "at", "on"], "answer": "between", "why": "He is in the middle of two people."},
    {"prompt": "“School starts ____ 9 o’clock.”", "options": ["at", "in", "on"], "answer": "at", "why": "Use at for a time."},
    {"prompt": "“We do not go to school ____ Sunday.”", "options": ["in", "on", "at"], "answer": "on", "why": "Use on for a day."},
    {"prompt": "“My birthday is ____ May.”", "options": ["in", "at", "on"], "answer": "in", "why": "Use in for a month."},
    {"prompt": "Which word is the preposition? “The ball is behind the door.”", "options": ["ball", "door", "behind"], "answer": "behind", "why": "Behind tells us where the ball is."}
  ]}'),
  (11, 5, 'homework', 'Prepositions', '11. Where is it?', '{"instructions": "Draw your room. Then write six sentences that tell where things are. Use in, on, under, behind and between."}'),
  (12, 1, 'lesson', 'Joining words', '12. And, but, or, because and so', '{"steps": [
    "A joining word joins words or sentences together. It is also called a conjunction.",
    "And adds something. “I like apples and bananas.”",
    "But shows a difference. “He is small but strong.”",
    "Or gives a choice. “Do you want tea or milk?”",
    "Because tells us why. “I stayed at home because I was ill.”",
    "So tells us what happened next. “It was raining, so I took my umbrella.”",
    "Your turn. Finish this: I like my school because."
  ]}'),
  (12, 3, 'quiz', 'Joining words', '12. Joining words quiz', '{"questions": [
    {"prompt": "“I like apples ____ bananas.”", "options": ["but", "because", "and"], "answer": "and", "why": "And adds one more thing."},
    {"prompt": "“He is small ____ strong.”", "options": ["because", "but", "or"], "answer": "but", "why": "But shows a difference."},
    {"prompt": "“Which one do you want, tea ____ milk?”", "options": ["because", "but", "or"], "answer": "or", "why": "Or gives a choice."},
    {"prompt": "“I stayed at home ____ I was ill.”", "options": ["so", "because", "or"], "answer": "because", "why": "Because tells us why."},
    {"prompt": "“It was raining, ____ I took my umbrella.”", "options": ["because", "or", "so"], "answer": "so", "why": "So tells us what happened next."},
    {"prompt": "Which is the joining word? “Meena sings and Ravi dances.”", "options": ["sings", "and", "dances"], "answer": "and", "why": "And joins the two parts."},
    {"prompt": "“The bag is old, ____ it is still good.”", "options": ["because", "but", "or"], "answer": "but", "why": "Old and still good are different ideas, so use but."},
    {"prompt": "Which sentence is correct?", "options": ["I ate a dosa, so I was hungry.", "I was hungry, so I ate a dosa.", "I was hungry, or I ate a dosa."], "answer": "I was hungry, so I ate a dosa.", "why": "First I was hungry. Then I ate."}
  ]}'),
  (12, 5, 'homework', 'Joining words', '12. Join them up', '{"instructions": "Write five sentences of your own. Use and, but, or, because and so, one in each sentence. Draw a circle around each joining word."}'),
  (13, 1, 'quiz', 'Grammar review', '13. Final grammar quiz', '{"questions": [
    {"prompt": "Which one is a complete sentence?", "options": ["My little sister.", "Likes music.", "My sister likes music."], "answer": "My sister likes music.", "why": "It tells us who, and what they do."},
    {"prompt": "What goes at the end of this sentence? “What is your name”", "options": ["A question mark", "A full stop", "A comma"], "answer": "A question mark", "why": "It asks something."},
    {"prompt": "Which word is a noun? “The farmer works hard.”", "options": ["hard", "works", "farmer"], "answer": "farmer", "why": "Farmer names a person."},
    {"prompt": "Which one is a proper noun?", "options": ["Chennai", "village", "city"], "answer": "Chennai", "why": "Chennai is the special name of one city."},
    {"prompt": "One bus, two ____", "options": ["busies", "buses", "buss"], "answer": "buses", "why": "Bus ends in s, so add es."},
    {"prompt": "Type the word for more than one “man”.", "answer": "men", "why": "Man has a special plural."},
    {"prompt": "“My aunt is a nurse. ____ works in a hospital.”", "options": ["It", "He", "She"], "answer": "She", "why": "An aunt is a woman, so we use she."},
    {"prompt": "“These are my friends. I play with ____.”", "options": ["them", "he", "they"], "answer": "them", "why": "After with, they becomes them."},
    {"prompt": "Which word is an adjective? “It was a cold night.”", "options": ["cold", "was", "night"], "answer": "cold", "why": "Cold tells us more about the night."},
    {"prompt": "“A train is ____ than a bicycle.”", "options": ["fast", "fastest", "faster"], "answer": "faster", "why": "We are comparing two things, so add er."},
    {"prompt": "Which word is the verb? “The children laugh loudly.”", "options": ["loudly", "children", "laugh"], "answer": "laugh", "why": "Laugh tells us what the children do."},
    {"prompt": "“There is ____ egg in the basket.” Choose a or an.", "options": ["a", "an"], "answer": "an", "why": "Egg starts with the sound e, so use an."},
    {"prompt": "“The flowers ____ beautiful.”", "options": ["am", "are", "is"], "answer": "are", "why": "There is more than one flower, so use are."},
    {"prompt": "“We ____ late yesterday.”", "options": ["was", "were", "are"], "answer": "were", "why": "Yesterday is in the past. Use were with we."},
    {"prompt": "“My father ____ rice every day.”", "options": ["eating", "eat", "eats"], "answer": "eats", "why": "My father is one person, so add s."},
    {"prompt": "“Last Sunday we ____ to the zoo.”", "options": ["go", "goes", "went"], "answer": "went", "why": "Last Sunday is in the past. Go becomes went."},
    {"prompt": "“The cat is hiding ____ the table.”", "options": ["under", "between", "at"], "answer": "under", "why": "The table is above the cat."},
    {"prompt": "“The shop opens ____ 10 o’clock.”", "options": ["on", "at", "in"], "answer": "at", "why": "Use at for a time."},
    {"prompt": "“I wore a sweater ____ it was cold.”", "options": ["because", "so", "or"], "answer": "because", "why": "Because tells us why."},
    {"prompt": "“I was tired, ____ I went to bed.”", "options": ["so", "because", "or"], "answer": "so", "why": "So tells us what happened next."}
  ]}'),
  (13, 3, 'homework', 'Grammar review', '13. My story', '{"instructions": "Write a short story of eight to ten sentences about a day you remember. Use capital letters and full stops, at least three adjectives, the past tense and two joining words. Read it aloud before you hand it in."}')
),
saved as (
  insert into public.tasks (class_id, kind, subject, topic, title, due_on, content)
  select new_class.id, kind, 'English', topic, title,
    date_trunc('week', current_date)::date + 7 * week + day, content::jsonb
  from course cross join new_class
  returning kind, due_on, content
)
select kind, count(*) as tasks, sum(jsonb_array_length(content -> 'questions')) as questions,
  min(due_on) as first_due, max(due_on) as last_due
from saved group by kind order by kind;
