# Dictionary expansion, phase 1: every excluded translation, and every change to a published entry

Build 0.2.0 (`expansion-01`, development, not published). Written from its `build-report.json` and `gate-report.json`: 487 excluded Portuguese translations of the 5,000 entries, and 84 changes to the 2,018 entries of 0.1.4.

Each reason is a rule of the build (`docs/DICTIONARY.md` §9 and §19). A name or a contraction has no Dictionary part of speech in the source, so the source's own is shown.

| Rule | What it means | Excluded |
| --- | --- | ---: |
| `brazilian` | The source tags this translation Brazil, and not Portugal. | 215 |
| `brazilian-only-word` | The translation has no variety, but every entry of that Portuguese word in the same source is labelled Brazil alone. The evidence column quotes it. | 54 |
| `brazilian-only-spelling` | The translation has no variety, but the same source calls that spelling the Brazilian one. The evidence column quotes it. | 21 |
| `brazilian-spelling` | Circumflex where the same gloss group also has the European spelling with an acute. | 23 |
| `inline-variety-marker` | The variety is written inside the text, not tagged: not read as a variety. | 3 |
| `other-variety` | Tagged for another country only. | 3 |
| `name-outside-category` | The translation belongs to another meaning of the name (an alphabet, a town), not to the month, country or language published. | 38 |
| `contraction-one-translation` | A contraction has no single translation: it depends on the sentence. | 5 |
| `ending` | A word ending, not a word. | 7 |
| `alternatives-with-slash` | Two alternatives in one text: not split by guessing. | 31 |
| `optional-words` | Optional words in brackets: not expanded by guessing. | 12 |
| `format` | Template code, gender marks or other text that is not a translation. | 11 |
| `no-text` | The source gives no text. | 41 |
| `duplicate` | The same translation twice in one sense or gloss group: published once. | 21 |
| `limit` | Over the contract's limit for the list. | 2 |

## `brazilian` (215)

The source tags this translation Brazil, and not Portugal.

| Entry | Part of speech | Translation | Gloss | Source tags |
| --- | --- | --- | --- | --- |
| Afrikaans | name | africâner | language | Brazil |
| American | noun | estado-unidense | person born in, or a citizen of, the U.S. | Brazil, feminine, masculine |
| American | noun | estadunidense | person born in, or a citizen of, the U.S. | Brazil, masculine |
| British | noun | bretões | history: ancient inhabitants of the southern part of Britain | Brazil, masculine, plural |
| Canadian | adjective | canadense | of or pertaining to Canada | Brazil |
| Canadian | noun | canadense | person from Canada | Brazil, feminine, masculine |
| Czech | name | tcheco | language | Brazil, masculine |
| Czech Republic | name | Tchéquia | country in Central Europe | Brazil, feminine |
| Egypt | name | Egito | country in North Africa | Brazil, masculine |
| El Salvador | name | El Salvador | country in Central America | Brazil, masculine |
| I love you | phrase | (eu) amo você | affirmation of romantic feeling | Brazil |
| I love you | phrase | (eu) te amo | affirmation of affection or deep caring | Brazil |
| Kiribati | name | Kiribati | Republic of Kiribati | Brazil, masculine |
| Madagascar | name | Madagascar | country in Southern Africa | Brazil |
| Turkmenistan | name | Turcomenistão | Central Asian country | Brazil |
| Turkmenistan | name | Turcomênia | Central Asian country | Brazil, feminine |
| United Arab Emirates | name | Emirados Árabes Unidos | country in West Asia | Brazil, masculine, plural |
| academic | adjective | acadêmico | belonging to an academy or other higher institution of learning | Brazil |
| academic | adjective | platônico | belonging to the school or philosophy of Plato | Brazil |
| academic | noun | acadêmico | Platonist | Brazil |
| academic | noun | acadêmico | person who attends an academy | Brazil |
| academic | noun | acadêmico | senior member of an academy, college, or university | Brazil |
| access | verb | acessar | computing: to have access to (data) | Brazil |
| access | verb | acessar | to gain or obtain access to | Brazil |
| antonym | noun | antônimo | word which has the opposite meaning | Brazil, masculine |
| application | noun | aplicativo | a computer program | Brazil, masculine |
| baby | noun | bebê | very young human being | Brazil, masculine |
| baby | noun | neném | very young human being | Brazil, masculine |
| back | verb | fazer marcha-à-ré | to go in the reverse direction | Brazil |
| baseball | noun | beisebol | ball game | Brazil, masculine |
| baseball | noun | bola de beisebol | ball used in baseball-game | Brazil, feminine |
| below | adverb | embaixo | in a lower place | Brazil |
| billion | numeral | bilhão | a thousand million (1,000,000,000); a milliard | Brazil, masculine |
| billion | numeral | trilhão | a million million; 1,000,000,000,000 | Brazil, masculine |
| burger | noun | xis | informal: hamburger | Brazil, masculine |
| by no means | phrase | coisa nenhuma | certainly not | Brazil |
| by no means | phrase | porra nenhuma | certainly not | Brazil, idiomatic, vulgar |
| cancer | noun | câncer | disease of uncontrolled cellular proliferation | Brazil, masculine |
| character | noun | caráter | distinguishing feature | Brazil, masculine |
| character | noun | caráter | moral strength | Brazil, masculine |
| check | noun | tique | mark used as an indicator | Brazil |
| check | verb | checar | to inspect, examine | Brazil |
| check | verb | checar | to verify or compare with a source of information | Brazil |
| check | verb | ticar | to mark with a checkmark | Brazil |
| concrete | noun | concreto | building material | Brazil, masculine |
| conductor | noun | cobrador | person who takes tickets on public transportation | Brazil, masculine |
| conductor | noun | condutor | person who takes tickets on public transportation | Brazil, masculine |
| conductor | noun | trocador | person who takes tickets on public transportation | Brazil, masculine |
| contact | noun | contato | an act of touching physically | Brazil, masculine |
| contact | noun | contato | an establishment of communication | Brazil, masculine |
| contact | noun | contato | electrical: a device designed for repetitive connections | Brazil, masculine |
| contact | noun | contato | someone with whom one is in communication | Brazil, masculine |
| contact | noun | lente de contato | colloquial: a contact lens | Brazil, feminine |
| contact | verb | contatar | establish communication with | Brazil |
| control | noun | controle | influence or authority over something | Brazil, masculine |
| convenient | adjective | cômodo | of or pertaining to convenience; simple; easy; expedient | Brazil |
| crash | noun | travamento | computer malfunction | Brazil, masculine |
| customs | noun | aduana | the duties or taxes imposed on imported or exported goods | Brazil, feminine |
| display | noun | tela | electronic screen | Brazil, feminine |
| do you speak English | phrase | você fala português? | do you speak...? (fill with the name of the current foreign language) | Brazil |
| down | adverb | embaixo | to the south | Brazil |
| earthquake | noun | terremoto | shaking of the surface of a planet | Brazil, masculine |
| experiment | noun | experimento | test under controlled conditions | Brazil, masculine |
| exploit | verb | explotar | use for one’s advantage | Brazil |
| fact | noun | fato | an honest observation | Brazil, masculine |
| fact | noun | fato | an objective consensus on a fundamental reality | Brazil, masculine |
| fact | noun | fato | information about a particular subject | Brazil, masculine |
| fact | noun | fato | something actual | Brazil, masculine |
| fact | noun | fato | something concrete used as a basis for further interpretation | Brazil, masculine |
| fact | noun | fato | something which has become real | Brazil, masculine |
| fifty | numeral | cinqüenta | cardinal number | Brazil |
| file | noun | arquivo | collection of papers | Brazil, masculine |
| file | noun | arquivo | computing: aggregation of data | Brazil, masculine |
| fraction | noun | fração | arithmetic: ratio | Brazil, feminine |
| fraction | noun | fração | part of a whole | Brazil, feminine |
| fuck up | verb | foder tudo | to make a mistake, to go wrong | Brazil |
| fuck you | phrase | tome no cu | fuck you | Brazil |
| fuck you | phrase | vá tomar no cu | fuck you | Brazil |
| gender | noun | gênero | biological sex | Brazil, masculine |
| gender | noun | gênero | division, class, kind | Brazil, masculine |
| gender | noun | gênero | grammar: division of nouns and pronouns | Brazil, masculine |
| gender | noun | gênero | identification as a man, a woman, or something else | Brazil, masculine |
| goal | noun | gol | (sport) act of placing the object into the goal | Brazil, masculine |
| goal | noun | gol | in many sports, an area into which the players attempt to put an object | Brazil, masculine |
| goal | noun | gol | point(s) scored | Brazil, masculine |
| gourmet | noun | gastrônomo | a person who appreciates good food | Brazil, masculine |
| have sex | verb | transar | take part in a sexual act | Brazil |
| head | noun | diretor | headmaster, headmistress | Brazil, masculine |
| head | noun | diretora | headmaster, headmistress | Brazil, feminine |
| hit | noun | assassinato | murder for criminal or political purposes | Brazil, masculine |
| hit | noun | pedrada | success, especially in the entertainment industry | Brazil, feminine, slang |
| job | noun | job | computing: task(s) carried out in batch mode | Brazil, masculine |
| joint | noun | baseado | marijuana cigarette | Brazil, masculine |
| joint | noun | beque | marijuana cigarette | Brazil, masculine |
| juice | noun | suco | beverage made of juice | Brazil, masculine |
| juice | noun | suco | liquid from a plant | Brazil, masculine |
| later | interjection | até mais | see you later | Brazil |
| later | interjection | falou | see you later | Brazil, colloquial |
| leek | noun | alho-poró | vegetable | Brazil, masculine |
| lemon | noun | limão siciliano | citrus fruit | Brazil |
| lottery | noun | loteria | scheme for the distribution of prizes by lot or chance | Brazil, feminine |
| make fun of | verb | zoar de | tease, ridicule | Brazil |
| man | interjection | cara | an interjection used to place emphasis upon something or someone | Brazil |
| manager | noun | gerenciador | person whose job is to manage something | Brazil, masculine |
| marriage | noun | matrimônio | state of being married | Brazil |
| may the Force be with you | phrase | que a Força esteja com você | wish someone luck | Brazil |
| mayor | noun | prefeito | leader of a city | Brazil, masculine |
| media | noun | mídia | means and institutions for publishing and broadcasting information | Brazil, feminine |
| media | noun | mídia | the journalists and other professionals who comprise the mass communication industry | Brazil, feminine |
| mouse | noun | camundongo | rodent of the genus Mus | Brazil, masculine |
| mouse | noun | mouse | computing: input device | Brazil, masculine |
| my name is | phrase | me chamo ... | a way to identify oneself | Brazil |
| notice | noun | percepção | act of observing | Brazil, feminine |
| opposite | noun | antônimo | antonym | Brazil, masculine |
| optimal | adjective | ótimo | the best | Brazil |
| pass away | verb | ir-se | to die (euphemistic) | Brazil |
| percentage | noun | porcentagem | part of a whole | Brazil, feminine |
| percentage | noun | porcentagem | share of the profits | Brazil, feminine |
| perception | noun | percepção | conscious understanding of something | Brazil, feminine |
| perception | noun | percepção | that which is detected by the five senses | Brazil, feminine |
| perception | noun | percepção | vision (ability) | Brazil, feminine |
| perspective | noun | perspectiva | appearance of depth in objects | Brazil, feminine |
| perspective | noun | perspectiva | choice of a single point of view | Brazil, feminine |
| perspective | noun | perspectiva | technique of representing three-dimensional objects on a two-dimensional surface | Brazil, feminine |
| perspective | noun | perspectiva | view, vista or outlook | Brazil, feminine |
| philharmonic | adjective | filarmônico | appreciative of the performance of music | Brazil |
| pick up | verb | pegar | to meet and seduce somebody for romantic purposes | Brazil |
| pillow | noun | travesseiro | soft cushion used to support the head in bed | Brazil, masculine |
| pineapple | noun | abacaxi | fruit | Brazil, masculine |
| pineapple | noun | abacaxi | plant | Brazil, masculine |
| pineapple | noun | abacaxi | slang: hand grenade | Brazil, masculine |
| plan | verb | planejar | to create a plan for | Brazil |
| plan | verb | planejar | to design | Brazil |
| playground | noun | parquinho | open space for children to play in | Brazil, masculine |
| playground | noun | playground | open space for children to play in | Brazil, masculine |
| playground | noun | playground | space to do what one pleases | Brazil, masculine |
| program | verb | planejar | to put together the schedule of an event | Brazil |
| protection | noun | proteção | process of keeping something safe | Brazil, feminine |
| quadrillion | numeral | quadrilhão | a thousand trillion (1,000,000,000,000,000); a billiard | Brazil, masculine |
| quadrillion | numeral | quatrilhão | a thousand trillion (1,000,000,000,000,000); a billiard | Brazil, masculine |
| quadrillion | numeral | septilhão | a million trillion, 1024 | Brazil, masculine |
| queer | adjective | queima-rosca | slang: of sexual or gender minorities | Brazil |
| quintillion | numeral | nonilhão | a million quadrillion, 1030 | Brazil, masculine |
| record | noun | registro | computing: set of data relating to a single individual or item | Brazil, masculine |
| record | noun | registro | information put into a lasting physical medium | Brazil, masculine |
| researcher | noun | pesquisador | one who researches | Brazil, masculine |
| researcher | noun | pesquisadora | one who researches | Brazil, feminine |
| respectively | adverb | respectivamente | in a relative manner | Brazil |
| right away | adverb | direto | very soon | Brazil |
| safe | adjective | legal | slang: wicked, cool, awesome | Brazil |
| safe | adjective | massa | slang: wicked, cool, awesome | Brazil |
| save | verb | salvar | computing: to write (a file) to a storage medium | Brazil |
| screen | noun | tela | viewing area of electronic output device | Brazil, feminine |
| section | noun | seção | cutting, part cut out | Brazilian, feminine |
| section | noun | seção | part of a document | Brazilian, feminine |
| section | noun | seção | part, piece or subdivision of anything | Brazilian, feminine |
| septillion | numeral | septilhão | a trillion trillion, 1024 | Brazil, masculine |
| service | noun | cerimônia | religious rite or ritual | Brazil, feminine |
| seventeen | numeral | dezessete | cardinal number | Brazil |
| six | numeral | meia | cardinal number | Brazil |
| sixteen | numeral | dezesseis | cardinal number 16 | Brazil |
| sleep over | verb | pousar | to sleep over | Brazil |
| snowstorm | noun | nevasca | bad weather involving blowing winds and snow | Brazil, feminine |
| spring | noun | espringue | nautical: line from an end to another vessel or mooring to limit surging | Brazil, masculine |
| square | noun | careta | slang: socially conventional person | Brazil, masculine |
| staff | noun | estafe | employees of a business | Brazil, masculine |
| staple | noun | grampo | U-shaped metal fastener | Brazil |
| start | verb | estartar | to begin | Brazil |
| stir up | verb | fazer agitação | to cause (trouble, etc.) | Brazil |
| strange | adjective | gozado | not normal | Brazil, colloquial |
| stress | noun | estresse | emotional pressure | Brazil |
| stress | verb | estressar | to apply emotional pressure to | Brazil |
| student | noun | acadêmica | person enrolled at a university | Brazil, feminine |
| student | noun | acadêmico | person enrolled at a university | Brazil, masculine |
| subject | noun | súdito | citizen in a monarchy | Brazil, masculine |
| subject | noun | súdito | person ruled over by another, especially a monarch or state authority | Brazil, masculine |
| subtle | adjective | sutil | of an argument or concept, words, etc.: requiring one to distinguish between fine points, especially if it is difficult to do so; difficult to grasp; not easily understood or obvious | Brazil |
| synonymous | adjective | sinônimo | genetics: with both forms yielding the same protein | Brazil |
| synonymous | adjective | sinônimo | having a similar meaning | Brazil |
| synonymous | adjective | sinônimo | having an identical meaning | Brazil |
| synonymous | adjective | sinônimo | of, or being a synonym | Brazil |
| take after | verb | puxar a | to resemble in appearance or habit | Brazil |
| take off | verb | decolar | to begin flight | Brazil |
| team | noun | equipe | group of people | Brazil, feminine |
| team | noun | time | group of people | Brazil, masculine |
| thank you | interjection | valeu | an expression of gratitude | Brazil, informal |
| then | adverb | daí | in that case | Brazil |
| then | adverb | daí | next in order | Brazil |
| there be | verb | ter | to exist | Brazil, colloquial |
| throw away | verb | jogar fora | discard or dispose of | Brazil |
| thus | adverb | assim | as a result | Brazil |
| toll | noun | pedágio | fee for using roads and bridges | Brazil, masculine |
| trailer | noun | trailer | furnished vehicle towed behind another, used as a dwelling when stationary | Brazil, masculine |
| trailer | noun | trailer | unpowered wheeled vehicle that is towed behind another, and used to carry equipment, with the exception of a caravan | Brazil, masculine |
| train | noun | trem | line of connected cars or carriages | Brazil, masculine |
| trillion | numeral | quintilhão | a million million million, 1018 | Brazil, masculine |
| trillion | numeral | trilhão | a million million, 1012 | Brazil, masculine |
| trouble | noun | encrenca | violent occurrence | Brazil, feminine |
| trouble | noun | treta | violent occurrence | Brazil, feminine, slang |
| turn | verb | virar | become | Brazil |
| turn | verb | virar | transitive: change fundamentally | Brazil |
| union | noun | matrimônio | marriage | Brazil, masculine |
| user | noun | usuária | person who uses a computer | Brazil, feminine |
| user | noun | usuário | one who uses drugs | Brazil, masculine |
| user | noun | usuário | one who uses something, a consumer | Brazil, masculine |
| user | noun | usuário | person who uses a computer | Brazil, masculine |
| very | adverb | de fato | true, truly | Brazil |
| volleyball | noun | vôlei | game | Brazil, masculine |
| well | interjection | é... | used in conversation to fill space | Brazil |
| western | noun | bangue-bangue | film or other dramatic work | Brazil, colloquial, masculine |
| what is your name | phrase | como você se chama? | what is your name? | Brazil |
| what is your name | phrase | qual é o seu nome? | what is your name? | Brazil |
| when in Rome, do as the Romans do | phrase | quando em Roma, faça como os romanos | behave as those around do | Brazilian |
| wire | noun | grampo | slang: hidden listening device on the person | Brazil, masculine |
| your | determiner | seu | belonging to you (singular; one owner) | Brazil, masculine |

## `brazilian-only-word` (54)

The translation has no variety, but every entry of that Portuguese word in the same source is labelled Brazil alone. The evidence column quotes it.

| Entry | Part of speech | Translation | Gloss | Source tags | Evidence |
| --- | --- | --- | --- | --- | --- |
| I love you | phrase | te amo | affirmation of romantic feeling |  | Brazil: I love you (affection and caring of family members or friends) |
| Israeli | adjective | israelense | of, from, or pertaining to Israel or the Israeli people | common-gender | Brazil, feminine, masculine: Israeli (of or relating to Israel) |
| Israeli | noun | israelense | person from Israel or of Israeli descent | feminine, masculine | Brazil, by-personal-gender, feminine, masculine: Israeli (person from Israel or of Israeli descent) |
| Polish | adjective | polonês | of Poland or its language |  | Brazil, not-comparable: Polish (of Poland or its language) |
| Polish | noun | polonês | the language of Poland | masculine | Brazil, masculine, uncountable: Polish (language) |
| Tajikistan | name | Tadjiquistão | Republic of Tajikistan | masculine | Brazil, alt-of, alternative, masculine, uncommon: alternative form of Tajiquistão |
| back | noun | zagueiro | a position behind most players on the team | masculine | Brazil, masculine: back (player in a position behind most players on the team) |
| bed | noun | caçamba | platform of a vehicle that supports the load | feminine | Brazil, feminine: bed (platform of a lorry where the load is hauled) |
| beneath | preposition | embaixo de | below |  | Brazil: beneath; below; under |
| bless you | interjection | Deus te crie | said to somebody who has sneezed |  | Brazil: gesundheit; bless you (said to someone who has just sneezed) |
| blow | verb | jogar fora | to squander |  | Brazil, transitive: to throw away; to discard; to scrap |
| blue | adjective | borocoxô | depressed |  | Brazil, familiar, feminine, masculine: a little sad, blue; dispirited, disheartened, lacking energy |
| body | noun | carroceria | largest or most important part of anything (e.g. car bodywork) | feminine | Brazil, feminine: body of a vehicle |
| body | noun | maiô | bodysuit |  | Brazil, masculine: leotard |
| brown | adjective | marrom | having a brown color/colour |  | Brazil, feminine, masculine: brown |
| brown | noun | marrom | colour | masculine | Brazil, masculine: brown |
| can | verb | jogar fora | to discard |  | Brazil, transitive: to throw away; to discard; to scrap |
| check | noun | checagem | inspection or examination | feminine | Brazil, feminine: check; the act of checking |
| comic | noun | gibi | cartoon story | masculine | Brazil, derogatory, masculine, obsolete: black boy |
| comic | noun | história em quadrinhos | cartoon story | feminine | Brazil, broadly, feminine: comic book |
| down | adjective | borocoxô | depressed |  | Brazil, familiar, feminine, masculine: a little sad, blue; dispirited, disheartened, lacking energy |
| drink | noun | drinque | served alcoholic beverage | masculine | Brazil, feminine, masculine: drink (a fancy alcoholic beverage) |
| everybody | pronoun | todo mundo | all people | masculine | Brazil, masculine: everyone; everybody |
| everyone | pronoun | todo mundo | every person | masculine | Brazil, masculine: everyone; everybody |
| fit | noun | piti | sudden outburst of emotion | masculine | Brazil, informal, masculine: scene; drama; tantrum (exhibition of strong emotions) |
| frequently | adverb | vira e mexe | at frequent intervals |  | Brazil, idiomatic, informal, not-comparable: often |
| fuck off | verb | cair fora | to go to hell, disappear, screw oneself |  | Brazil, colloquial: to piss off; to leave |
| fuck off | verb | vai se foder | to go to hell, disappear, screw oneself |  | Brazil, alt-of, alternative: alternative form of vai-te foder |
| fuck off | verb | vai tomar no cu | to go to hell, disappear, screw oneself |  | Brazil, vulgar: fuck off! |
| hostess | noun | aeromoça | stewardess | feminine | Brazil, colloquial, feminine: female flight attendant, air hostess |
| identification | noun | RG | document serving as evidence of a person's identity |  | Brazil, masculine: ID card (ID card issued in Brazil) |
| identification | noun | carteira de identidade | document serving as evidence of a person's identity |  | Brazil, feminine: ID card (card or badge showing the official identity of the wearer) |
| jerk off | verb | tocar punheta | to masturbate |  | Brazil, intransitive, slang, vulgar: to wank; to jerk off (to masturbate) |
| jewellery | noun | joalheria | personal ornamentation | feminine | Brazil, feminine: jewelry store |
| land | verb | aterrissar | to bring to land |  | Brazil, intransitive: to land (to descend to a surface, especially from the air) |
| land | verb | aterrissar | to descend to a surface, especially from the air |  | Brazil, intransitive: to land (to descend to a surface, especially from the air) |
| mess up | verb | bagunçar | to make a mess of |  | Brazil, intransitive: to become messed up |
| money | noun | dindim | means of exchange and measure of value | masculine, slang | Brazil, Northeast-Brazil, masculine, regional: a frozen dessert in a tube, freezepop, ice pop, freezie |
| pocket | noun | caçapa | billiards: net into which balls are struck | feminine | Brazil, feminine: pocket (net into which balls are struck) |
| produce | noun | hortifrúti | harvested agricultural goods collectively | masculine | Brazil, masculine: marketplace where horticultural products, such as fruits and vegetables, are sold |
| queer | adjective | bambi | slang: of sexual or gender minorities | São-Paulo | Brazil, derogatory, figuratively, masculine: a player or supporter of São Paulo football team |
| random | adjective | randômico | computing: pseudorandom |  | Brazil: random |
| random | adjective | randômico | mathematics: of or relating to probability distribution |  | Brazil: random |
| ship | noun | ship | fictional relationship | masculine | Brazil, masculine, slang: ship (a fictional romantic relationship between two characters, either real or themselves fictional) |
| side | noun | time | set of opponents in a game | masculine | Brazil, informal, masculine: sexual orientation |
| sign | noun | língua de sinais | sign language in general | feminine | Brazil, feminine: synonym of linguagem de sinais |
| spread | noun | chimia | food designed to be spread | feminine | Brazil, South-Brazil, feminine, uncountable: jam (bread spread) |
| square | noun | jogo da velha | the # symbol on a telephone | masculine | Brazil, colloquial, masculine: number sign (the character #) |
| stand up | verb | dar um bolo | to avoid a prearranged meeting |  | Brazil, alt-of, alternative, idiomatic: alternative form of dar o bolo, but using indefinite article um instead of definite article o |
| stray | noun | vira-lata | domestic animal at large or lost |  | Brazil, by-personal-gender, feminine, masculine: a person who dislikes their own country and culture and/or prefers what is foreign (especially American). |
| under | preposition | embaixo de | beneath the surface of |  | Brazil: beneath; below; under |
| upside down | adjective | de ponta-cabeça | inverted |  | Brazil, colloquial, not-comparable: upside down (inverted) |
| upside down | adverb | de ponta-cabeça | inverted |  | Brazil, colloquial, not-comparable: upside down (inverted) |
| van | noun | van | a covered vehicle | feminine | Brazil, feminine: van (a covered vehicle used for carrying goods) |

## `brazilian-only-spelling` (21)

The translation has no variety, but the same source calls that spelling the Brazilian one. The evidence column quotes it.

| Entry | Part of speech | Translation | Gloss | Source tags | Evidence |
| --- | --- | --- | --- | --- | --- |
| British | adjective | britônico | history: of the ancient inhabitants of the southern part of Britain | masculine | Brazilian Portuguese standard spelling of britónico |
| Czech Republic | name | República Tcheca | country in Central Europe | feminine | Brazilian Portuguese standard spelling of República Checa: Czech Republic (a country in Central Europe) |
| Japanese | adjective | nipônico | of or relating to Japan |  | Brazilian Portuguese standard spelling of nipónico |
| board | noun | comitê | managing committee | masculine | Brazilian Portuguese standard form of comité |
| check | noun | controle | control, limit or stop | masculine | Brazilian Portuguese standard form of controlo |
| collegiate | adjective | acadêmico | of, or relating to a college, or college students | masculine | Brazilian Portuguese standard spelling of académico |
| comic | noun | cartum | cartoon story | masculine | Brazilian Portuguese standard form of cartune |
| committee | noun | comitê | group of persons convened for the accomplishment of some specific purpose | masculine | Brazilian Portuguese standard form of comité |
| government | noun | controle | management or control of a system | masculine | Brazilian Portuguese standard form of controlo |
| harassment | noun | incômodo | deliberate pestering or annoying | masculine | Brazilian Portuguese standard spelling of incómodo |
| indeed | adverb | de fato | modal: truly; in fact; actually |  | Brazilian Portuguese standard form of de facto |
| indeed | interjection | de fato | indication of agreement |  | Brazilian Portuguese standard form of de facto |
| mail | noun | correio eletrônico | electronic mail | masculine | Brazilian Portuguese standard spelling of correio eletrónico |
| make up | verb | maquiar | to apply cosmetics |  | Brazilian Portuguese standard form of maquilhar |
| nineteen | numeral | dezenove | cardinal number |  | Brazilian Portuguese standard form of dezanove |
| penny | noun | pêni | 1/240 of a pound sterling or Irish pound | masculine | Brazilian Portuguese standard spelling of péni |
| room | noun | cômodo | division in a building | masculine | Brazilian Portuguese standard spelling of cómodo |
| society | noun | grêmio | group of persons who meet from time to time to engage in a common interest | masculine | Brazilian Portuguese standard spelling of grémio |
| thin | adjective | tênue | having little body fat or flesh; slim; slender; lean; gaunt |  | Brazilian Portuguese standard spelling of ténue |
| thin | adjective | tênue | of low viscosity or low specific gravity |  | Brazilian Portuguese standard spelling of ténue |
| type | noun | gênero | grouping based on shared characteristics | masculine | Brazilian Portuguese standard spelling of género |

## `brazilian-spelling` (23)

Circumflex where the same gloss group also has the European spelling with an acute.

| Entry | Part of speech | Translation | Gloss | Source tags |
| --- | --- | --- | --- | --- |
| Armenian | name | armênio | language | masculine |
| Armenian | adjective | armênio | of, from, or pertaining to Armenia, Armenians, the language or alphabet |  |
| Armenian | noun | armênia | person | feminine |
| Armenian | noun | armênio | person | masculine |
| Estonian | adjective | estônio | of, from, or pertaining to the country of Estonia, its people or their language |  |
| Kenya | name | Quênia | country in Eastern Africa | masculine |
| Latvia | name | Letônia | country | feminine |
| Monaco | name | Mônaco | country in Europe | masculine |
| North Macedonia | name | Macedônia do Norte | country in Europe | feminine |
| Poland | name | Polônia | European country | feminine |
| Romania | name | Romênia | South-Eastern European country | feminine |
| Slovenia | name | Eslovênia | country in Europe | feminine |
| Yemen | name | Iêmen | Republic of Yemen | masculine |
| economic | adjective | econômico | cheap |  |
| economic | adjective | econômico | pertaining to an economy |  |
| electronic | adjective | eletrônico | generated by electronic device |  |
| electronic | adjective | eletrônico | of or pertaining to the Internet |  |
| electronic | adjective | eletrônico | operating on behavior of electrons |  |
| electronic | adjective | eletrônico | pertaining to electrons |  |
| kilometre | noun | quilômetro | unit of measure | masculine |
| oxygen | noun | oxigênio | atom of oxygen | masculine |
| oxygen | noun | oxigênio | chemical element | masculine |
| totemic | adjective | totêmico | serving as, or relating to, a totem |  |

## `inline-variety-marker` (3)

The variety is written inside the text, not tagged: not read as a variety.

| Entry | Part of speech | Translation | Gloss | Source tags |
| --- | --- | --- | --- | --- |
| current | adjective | atual (br) | generally accepted, used, practiced, or prevalent at the moment |  |
| penny | noun | péni (P) | 1/100 of a pound sterling or British pound | masculine |
| penny | noun | pêni (B) | 1/100 of a pound sterling or British pound | masculine |

## `other-variety` (3)

Tagged for another country only.

| Entry | Part of speech | Translation | Gloss | Source tags |
| --- | --- | --- | --- | --- |
| boy | noun | mancebo | male child | Angola |
| boy | noun | mancebo | young man | Angola |
| man | noun | mane | adult male human | Timor-Leste, masculine |

## `name-outside-category` (38)

The translation belongs to another meaning of the name (an alphabet, a town), not to the month, country or language published.

| Entry | Part of speech | Translation | Gloss | Source tags |
| --- | --- | --- | --- | --- |
| Arabic | name | árabe | alphabet | masculine |
| Australia | name | Austrália | continent of Australia | feminine |
| Chad | name | Chade | lake | masculine |
| China | name | China | civilization of the Chinese people | feminine |
| China | name | China | region corresponding to the People's Republic of China and Taiwan | feminine |
| Chinese | name | chinês | writing system of Chinese | masculine |
| Georgia | name | Geórgia | female given name | feminine |
| Georgia | name | Geórgia | state of the United States of America | feminine |
| Great Britain | name | Grã-Bretanha | island | feminine |
| Ireland | name | Irlanda | island | feminine |
| Irish | name | irlandeses | the people | plural |
| Israel | name | Israel | Biblical: name given to Jacob | masculine |
| Israel | name | Israel | given name | masculine |
| Jordan | name | Jordana | female given name | feminine |
| Jordan | name | Jordão | male given name | masculine |
| Jordan | name | Jordão | river | masculine |
| Luxembourg | name | Luxemburgo | canton in Luxembourg | masculine |
| Luxembourg | name | Luxemburgo | capital city |  |
| Luxembourg | name | Luxemburgo | province in Belgium | masculine |
| Malta | name | Malta | island | feminine |
| Mauritius | name | Do-Cerne | island | archaic, feminine |
| Mauritius | name | Maurícia | island | feminine |
| May | name | mai. | abbreviation of the month above | masculine |
| Monaco | name | Cidade do Mónaco | capital city | feminine |
| Monaco | name | Mónaco | capital city | Portugal, masculine |
| Monaco | name | Mónaco-Ville | capital city | Portugal, feminine |
| Monaco | name | Mônaco | capital city | Brazil, masculine |
| Monaco | name | Mônaco-Ville | capital city | Brazil, feminine |
| New Zealand | name | neozelandês | attributive form - relating to New Zealand |  |
| Niger | name | Níger | river | masculine |
| Palestine | name | Palestina | geographic region | feminine |
| Palestine | name | Palestina | historical: Roman province | feminine |
| Palestine | name | Palestina | historical: former British Mandate | feminine |
| Palestine | name | Palestina | historical: former British entity | feminine |
| San Marino | name | San Marino | capital city | feminine |
| Taiwan | name | Formosa | East Asian island | feminine |
| Taiwan | name | Ilha Formosa | East Asian island | feminine |
| Taiwan | name | Taiwan | East Asian island | masculine |

## `contraction-one-translation` (5)

A contraction has no single translation: it depends on the sentence.

| Entry | Part of speech | Translation | Gloss | Source tags |
| --- | --- | --- | --- | --- |
| I've | contraction | tenho | I have |  |
| don't | verb | não | do not |  |
| isn't | verb | não é | is not |  |
| it's | contraction | tem | it has |  |
| it's | contraction | é | it is |  |

## `ending` (7)

A word ending, not a word.

| Entry | Part of speech | Translation | Gloss | Source tags |
| --- | --- | --- | --- | --- |
| let's | verb | -amos | let us; forming first-person plural imperative |  |
| let's | verb | -emos | let us; forming first-person plural imperative |  |
| most | adverb | -íssimo | highly |  |
| to | particle | -ar | infinitive-marker |  |
| to | particle | -er | infinitive-marker |  |
| to | particle | -ir | infinitive-marker |  |
| to | particle | -or | infinitive-marker |  |

## `alternatives-with-slash` (31)

Two alternatives in one text: not split by guessing.

| Entry | Part of speech | Translation | Gloss | Source tags |
| --- | --- | --- | --- | --- |
| about | preposition | preocupado/lidando com | concerned with, engaged in |  |
| apologize | verb | pedir desculpas/perdão | to express regret |  |
| away | adverb | suma/some daqui | equivalent to an imperative: Go or come away; begone; take away |  |
| away | adverb | vai/vá embora | equivalent to an imperative: Go or come away; begone; take away |  |
| blood | noun | teste/amostra de sangue | blood test or blood sample |  |
| drive | noun | viagem/passeio (de carro/automóvel) | trip made in a motor vehicle |  |
| feel | verb | pensar/crer/achar que | transitive: to think or believe |  |
| finally | adverb | no fim/final | at the end |  |
| first floor | noun | primeiro andar/piso | floor above the ground floor | masculine |
| get | verb | chegar em/a | to arrive at |  |
| get drunk | verb | deixar bêbado/bêbedo | transitive; to make drunk |  |
| get drunk | verb | ficar bêbado/bêbedo | to intoxicate oneself with alcohol |  |
| go away | interjection | se/te manda! | interjection |  |
| go away | interjection | vá/vai embora! | interjection |  |
| itself | pronoun | ele/ela mesmo | (emphatic) it |  |
| log in | verb | fazer/realizar login (o) | gain access to a computer system |  |
| long | adverb | por muito/bastante tempo | for a long duration |  |
| most | adverb | o/a/os/as mais | forming the superlative |  |
| once | conjunction | logo após/depois | as soon as |  |
| otherwise | adverb | de outra forma/maneira | differently, in another way |  |
| otherwise | adverb | de outro jeito/modo | differently, in another way |  |
| put out | verb | colocar/botar/pôr para fora | to place outside or eject |  |
| set on fire | verb | botar/tacar fogo | cause to begin to burn | informal |
| southern | adjective | do sul/Sul | of or pertaining to a southern region |  |
| succeed | verb | ter/obter sucesso/êxito | to obtain the object desired; to accomplish what is attempted or intended; to have a prosperous issue or termination; to be successful |  |
| sun | noun | nascer/pôr do sol | sunrise or sunset | masculine |
| this year | adverb | este/neste ano | during the current year |  |
| throughout | preposition | por/em todo, sobre | in every part of; all through |  |
| under | preposition | menos que/de | less than |  |
| volleyball | noun | bola de vôlei/vólei | ball used to play the game | feminine |
| yourself | pronoun | você/tu mesmo | you, used emphatically | masculine |

## `optional-words` (12)

Optional words in brackets: not expanded by guessing.

| Entry | Part of speech | Translation | Gloss | Source tags |
| --- | --- | --- | --- | --- |
| cell | noun | (telefone) celular | informal: a cellular telephone | masculine |
| common | adjective | (género) comum | grammar: of the gender resulting from the coalescence of the masculine and feminine genders |  |
| e.g. | adverb | (por exemplo) ex. | initialism used to introduce an illustrative example or short list of examples |  |
| here | adverb | (para) aqui | to this place |  |
| here | adverb | (para) cá | to this place |  |
| hot | adjective | (muito) quente | having a high temperature |  |
| origin | noun | (de um rio) nascente | source of a river, information, goods, etc. | feminine |
| secretary | noun | (portugal) secretária | type of desk |  |
| silver | noun | (moedas de) prata | coins | feminine |
| up | adverb | (para) cima | away from earth’s surface |  |
| whom | pronoun | (for nonhumans) o quê | what person or people, object of a preposition (dative) |  |
| whom | pronoun | (for nonhumans) o quê | what person; object of a verb (accusative) |  |

## `format` (11)

Template code, gender marks or other text that is not a translation.

| Entry | Part of speech | Translation | Gloss | Source tags |
| --- | --- | --- | --- | --- |
| French | adjective | {{t+\|1=pt\|2=francês}} | of or relating to the French language |  |
| act | verb | agir (sobre/em) | to have an effect on |  |
| cellar | verb | armazenar (na cave/adega) | to store in cellar |  |
| consider | verb | ter (por/como) | assign some quality to |  |
| feeling | noun | sentimentos m pl por... | in plural: emotional attraction or desire |  |
| herself | pronoun | a si (própria/mesma) | (reflexive object) her |  |
| nonillion | numeral | quintilião m nonilhão | 1030 | Angola, Brazil, Portugal, masculine |
| output | noun | saída (de dados/informação) | data sent out of the computer | feminine |
| quadrillion | numeral | quadrilião m quatrilião | a million trillion, 1024 | Angola, Portugal, masculine |
| quintillion | numeral | trilião m quintilhão | a billion billion, 1018 | Angola, Brazil, Portugal, masculine |
| web | noun | rede fna | any interconnected set of persons, places, or things |  |

## `no-text` (41)

The source gives no text.

| Entry | Part of speech | Translation | Gloss | Source tags |
| --- | --- | --- | --- | --- |
| at | preposition | (none) | in or very near a particular place |  |
| be | verb | (none) | auxiliary: used to express intent, obligation, appropriateness or relative future occurrence |  |
| be | verb | (none) | auxiliary: used to form the continuous aspect of various tenses |  |
| be | verb | (none) | auxiliary: used to form the continuous aspect of various tenses |  |
| do | verb | (none) | in negations |  |
| do | verb | (none) | in questions |  |
| do | verb | (none) | referring to an earlier verb (pro-verb) |  |
| get | verb | (none) | to become |  |
| have | verb | (none) | 10. auxiliary used in forming the perfect and the past perfect tenses |  |
| it | pronoun | (none) | subject of impersonal statement |  |
| love | verb | (none) | have a strong affection for |  |
| of | preposition | (none) | connecting numeral or quantifier with quantified |  |
| one | pronoun | (none) | impersonal pronoun; one thing or person |  |
| one | pronoun | (none) | indefinite personal pronoun; any person, people in general |  |
| one | pronoun | (none) | indefinite personal pronoun; any person, people in general |  |
| shall | verb | (none) | in questions to suggest a possible future action |  |
| shall | verb | (none) | indicating the simple future tense |  |
| text | verb | (none) | to send a text message to |  |
| the | article | (none) | introducing dates in a letter, such as "the 1st of May 2025" |  |
| them | pronoun | (none) | third personal plural pronoun used after a preposition or as the object of a verb |  |
| them | pronoun | (none) | third personal plural pronoun used after a preposition or as the object of a verb |  |
| will | verb | (none) | indicating future action |  |
| will | verb | (none) | indicating future action | colloquial |
| would | verb | (none) | indicating a possible (but not definite) future action or state |  |
| would | verb | (none) | indicating a possible (but not definite) future action or state |  |
| would | verb | (none) | indicating a possible (but not definite) future action or state |  |
| would | verb | (none) | indicating an action in the past that happened repeatedly or commonly |  |
| would | verb | (none) | indicating an action in the past that happened repeatedly or commonly |  |
| would | verb | (none) | indicating an action in the past that happened repeatedly or commonly |  |
| would | verb | (none) | indicating an action in the past that was planned or intended |  |
| would | verb | (none) | indicating an action in the past that was planned or intended |  |
| would | verb | (none) | indicating an action or state that is conditional on another |  |
| would | verb | (none) | indicating an action or state that is conditional on another |  |
| would | verb | (none) | used to express a polite request |  |
| would | verb | (none) | used to express a polite request |  |
| you | pronoun | (none) | object pronoun: the group being addressed |  |
| you | pronoun | (none) | object pronoun: the person being addressed |  |
| you | pronoun | (none) | object pronoun: the person being addressed |  |
| you | pronoun | (none) | object pronoun: the person being addressed |  |
| you | pronoun | (none) | object pronoun: the person being addressed |  |
| you | pronoun | (none) | object pronoun: the person being addressed |  |

## `duplicate` (21)

The same translation twice in one sense or gloss group: published once.

| Entry | Part of speech | Translation | Gloss | Source tags |
| --- | --- | --- | --- | --- |
| Belgian | adjective | belga | of or pertaining to Belgians or Belgian people |  |
| Egyptian | adjective | egipciano | of, from, or pertaining to Egyptians |  |
| Egyptian | adjective | egípcio | of, from, or pertaining to Egyptians |  |
| Hebrew | adjective | hebraico | pertaining to the language |  |
| afford | verb | fornecer | to provide; furnish |  |
| apart | preposition | à parte | aside; away |  |
| apart | preposition | à parte | in a state of separation |  |
| choose | verb | escolher | to decide to act in a certain way | masculine |
| element | noun | fundamento | simplest or essential part or principle of anything | masculine |
| good | adjective | boa | favorable | feminine |
| measurement | noun | medição | act of measuring |  |
| organic | adjective | orgânico | chemistry: relating to the compounds of carbon |  |
| planning | noun | planeamento | act of formulating of a course of action | masculine |
| purchase | verb | comprar | to obtain by paying money or its equivalent; to buy for a price |  |
| sake | noun | causa | cause, interest or account |  |
| several | determiner | vários | diverse; different; various |  |
| song | noun | música | musical composition | feminine |
| step | noun | etapa | proceeding; measure; action; act |  |
| well | interjection | ora | exclamation of surprise |  |
| would | verb | por favor? | used to express a polite request | formal |
| would | verb | por favor? | used to express a polite request | formal |

## `limit` (2)

Over the contract's limit for the list.

| Entry | Part of speech | Translation | Gloss | Source tags |
| --- | --- | --- | --- | --- |
| point | noun | agulha | railroad switch | feminine |
| point | noun | direção | compass point | feminine |

## Changes to published entries (84)

`check-dictionary` compares 0.2.0 with 0.1.4 field by field and fails on a change no rule explains. 1,676 published entries also gained a frequency rank; that is their only other change.

| Entry | Field | Removed | Added | Rule |
| --- | --- | --- | --- | --- |
| `en:affect:verb` | related |  | derived en:affected:adjective | links to entries new in this version |
| `en:afternoon:noun` | related |  | derived en:good-afternoon:phrase | links to entries new in this version |
| `en:antivirus:noun` | variants |  | anti-virus | spelling the source declares, added by the new selection |
| `en:apply:verb` | related |  | derived en:application:noun | links to entries new in this version |
| `en:attend:verb` | related |  | derived en:tend:verb | links to entries new in this version |
| `en:bed:noun` | translations | caçamba [unmarked] |  | left out by rule: brazilian-only-word |
| `en:bleed:verb` | related |  | phrasal_verb en:bleed-out:verb | links to entries new in this version |
| `en:bless:verb` | related |  | derived en:god-bless-you:interjection, idiom en:bless-you:interjection | links to entries new in this version |
| `en:blow:verb` | translations | jogar fora [unmarked] |  | left out by rule: brazilian-only-word |
| `en:bona-fide:adjective` | variants |  | bonafide | spelling the source declares, added by the new selection |
| `en:breakdown:noun` | variants |  | break down | spelling the source declares, added by the new selection |
| `en:businessman:noun` | variants |  | business man | spelling the source declares, added by the new selection |
| `en:by:preposition` | related |  | derived en:by-dint-of:preposition, derived en:by-means-of:preposition, idiom en:bit-by-bit:adverb, idiom en:by-the-way:phrase | links to entries new in this version |
| `en:certain:adjective` | related |  | derived en:certainly:adverb | links to entries new in this version |
| `en:collegiate:adjective` | translations | acadêmico [unmarked] |  | left out by rule: brazilian-only-spelling |
| `en:comic:noun` | translations | cartum [unmarked], gibi [unmarked], história em quadrinhos [unmarked] |  | left out by rule: brazilian-only-spelling, brazilian-only-word |
| `en:crystallization:noun` | variants |  | crystalisation | spelling the source declares, added by the new selection |
| `en:each:determiner` | related |  | derived en:each-other:pronoun | links to entries new in this version |
| `en:else:adjective` | related |  | derived en:anything-else:pronoun | links to entries new in this version |
| `en:environment:noun` | related |  | derived en:environmental:adjective | links to entries new in this version |
| `en:equal:noun` | related |  | derived en:equally:adverb | links to entries new in this version |
| `en:estimation:noun` | related |  | derived en:estimate:noun | links to entries new in this version |
| `en:every:determiner` | related |  | derived en:everybody:pronoun | links to entries new in this version |
| `en:expose:verb` | related |  | derived en:exposure:noun | links to entries new in this version |
| `en:forbid:verb` | related |  | idiom en:god-forbid:interjection | links to entries new in this version |
| `en:from-here-on-out:phrase` | variants |  | from hereon out | spelling the source declares, added by the new selection |
| `en:fueling:noun` | variants |  | fuelling | spelling the source declares, added by the new selection |
| `en:further:adjective` | related |  | derived en:furthermore:adverb | links to entries new in this version |
| `en:government:noun` | translations | controle [unmarked] |  | left out by rule: brazilian-only-spelling |
| `en:harassment:noun` | translations | incômodo [unmarked] |  | left out by rule: brazilian-only-spelling |
| `en:high:adjective` | related |  | derived en:height:noun | links to entries new in this version |
| `en:horsepower:noun` | variants |  | horse-power | spelling the source declares, added by the new selection |
| `en:hostess:noun` | translations | aeromoça [unmarked] |  | left out by rule: brazilian-only-word |
| `en:infect:verb` | related |  | derived en:infection:noun | links to entries new in this version |
| `en:instead:adverb` | related |  | derived en:instead-of:preposition | links to entries new in this version |
| `en:interest:verb` | related |  | derived en:interested:adjective, derived en:interesting:adjective | links to entries new in this version |
| `en:involve:verb` | related |  | derived en:involved:adjective | links to entries new in this version |
| `en:jerk:verb` | related |  | phrasal_verb en:jerk-off:verb | links to entries new in this version |
| `en:jewellery:noun` | translations | joalheria [unmarked] |  | left out by rule: brazilian-only-word |
| `en:lead:verb` | related |  | derived en:leader:noun, derived en:leading:noun, idiom en:all-roads-lead-to-rome:phrase | links to entries new in this version |
| `en:learn:verb` | related |  | derived en:learned:adjective, derived en:learning:noun | links to entries new in this version |
| `en:lie:verb` | related |  | phrasal_verb en:lie-down:verb | links to entries new in this version |
| `en:like:verb` | related |  | derived en:unlike:preposition | links to entries new in this version |
| `en:mama:noun` | variants |  | ma ma | spelling the source declares, added by the new selection |
| `en:manage:verb` | related |  | derived en:management:noun, derived en:manager:noun | links to entries new in this version |
| `en:miss:verb` | related |  | phrasal_verb en:miss-out:verb | links to entries new in this version |
| `en:more:noun` | pronunciations | /ˈmɔː.ɹeɪ/ - |  | left out by rule: another-word |
| `en:mother:noun` | pronunciations | /ˈmɒθə(ɹ)/ - |  | left out by rule: another-word |
| `en:name:verb` | related |  | phrasal_verb en:name-after:verb | links to entries new in this version |
| `en:on:preposition` | related |  | derived en:on-foot:phrase | links to entries new in this version |
| `en:os:noun` | pronunciations | /oʊz/ US, /əʊz/ UK |  | left out by rule: another-word |
| `en:paint:verb` | related |  | derived en:painting:noun | links to entries new in this version |
| `en:pay:verb` | related |  | idiom en:pay-attention:verb | links to entries new in this version |
| `en:penny:noun` | translations | pêni [unmarked] |  | left out by rule: brazilian-only-spelling |
| `en:pocket:noun` | translations | caçapa [unmarked] |  | left out by rule: brazilian-only-word |
| `en:press:verb` | related |  | derived en:express:noun | links to entries new in this version |
| `en:presuppose:verb` | variants |  | pre-suppose | spelling the source declares, added by the new selection |
| `en:prior:adjective` | related |  | derived en:prior-to:preposition | links to entries new in this version |
| `en:profession:noun` | related |  | derived en:professional:adjective, derived en:professional:noun | links to entries new in this version |
| `en:prove:verb` | pronunciations | /pɹəʊv/ UK |  | left out by rule: another-word |
| `en:queer:adjective` | translations | bambi [unmarked] |  | left out by rule: brazilian-only-word |
| `en:rather:adverb` | related |  | derived en:rather-than:preposition | links to entries new in this version |
| `en:resist:verb` | related |  | derived en:resistance:noun | links to entries new in this version |
| `en:respect:noun` | related |  | derived en:with-respect-to:preposition | links to entries new in this version |
| `en:room:noun` | translations | cômodo [unmarked] |  | left out by rule: brazilian-only-spelling |
| `en:round:verb` | variants | around |  | left out by rule: another-entry |
| `en:round:verb` | related |  | phrasal_verb en:round-off:verb | links to entries new in this version |
| `en:self-aggrandizement:noun` | variants |  | self-aggrandisement | spelling the source declares, added by the new selection |
| `en:sleep:verb` | related |  | phrasal_verb en:sleep-in:verb | links to entries new in this version |
| `en:some:pronoun` | variants | sum |  | left out by rule: another-entry |
| `en:spite:noun` | related |  | idiom en:in-spite-of:preposition | links to entries new in this version |
| `en:stray:noun` | translations | vira-lata [unmarked] |  | left out by rule: brazilian-only-word |
| `en:supple:adjective` | related |  | derived en:supply:noun, derived en:supply:verb | links to entries new in this version |
| `en:teammate:noun` | variants |  | team-mate | spelling the source declares, added by the new selection |
| `en:that:determiner` | related |  | derived en:that-s:abbreviation | links to entries new in this version |
| `en:therefore:adverb` | related |  | derived en:i-think-therefore-i-am:phrase | links to entries new in this version |
| `en:top:noun` | related |  | derived en:atop:preposition | links to entries new in this version |
| `en:tortoiseshell:noun` | variants |  | tortoise-shell | spelling the source declares, added by the new selection |
| `en:up:adjective` | related |  | derived en:upside-down:adverb | links to entries new in this version |
| `en:upside-down:adjective` | translations | de ponta-cabeça [unmarked] |  | left out by rule: brazilian-only-word |
| `en:used:adjective` | related |  | idiom en:get-used:verb | links to entries new in this version |
| `en:usual:adjective` | related |  | derived en:usually:adverb | links to entries new in this version |
| `en:view:verb` | related |  | derived en:review:noun, derived en:review:verb | links to entries new in this version |
| `en:wear:verb` | related |  | phrasal_verb en:wear-out:verb | links to entries new in this version |
