# Bygone batch 2: spot-check (BY-03)

For owner task O-02 in [bygone-backlog.md](bygone-backlog.md). Batch 2 is **164 events from ancient and medieval history** in [content/bygone/batch-2.json](../content/bygone/batch-2.json), chosen to spread the bank beyond Europe (40% of this batch is from Asia, Africa and the Middle East; the pilot was 55% European).

**How they were checked:** each event was drafted by Claude, then `node tools/bygone-bank-check.mjs --sources` read its Wikipedia article and confirmed the year appears in it (164 of 164 after one change: "Dante completes the Divine Comedy" became Dante's death, because the poem's finishing date is only "around 1321"). Claude then re-read every event against the facts and fixed one title (the Sui dynasty was founded in 581 but only reunited China in 589). All are stored to the year; the game only ever shows years.

The 20 below lean towards traditional or less familiar dates and events outside Europe, where a second pair of eyes helps most.

## The 20 to check

For each: is the **date** right, is the **event** described fairly, and does the **title** avoid giving the date away? Reply with the numbers of any that are wrong (and what to change), or "all fine".

| # | Date stored | Event (title) | Shown after the set (detail) | Source |
|---|---|---|---|---|
| 1 | 1279 BC | Ramesses II becomes pharaoh of Egypt | He reigned for 66 years and built the great temples at Abu Simbel. | [Ramesses II](https://en.wikipedia.org/wiki/Ramesses_II) |
| 2 | 753 BC | Romulus founds the city of Rome, according to legend | Romans counted their years from this traditional founding date. | [Founding of Rome](https://en.wikipedia.org/wiki/Founding_of_Rome) |
| 3 | 331 BC | Alexander the Great founds the city of Alexandria in Egypt | It became home to the ancient world's most famous library. | [Alexandria](https://en.wikipedia.org/wiki/Alexandria) |
| 4 | 202 BC | Liu Bang founds the Han dynasty in China | The Han ruled for four centuries; Chinese people still call themselves Han. | [Han dynasty](https://en.wikipedia.org/wiki/Han_dynasty) |
| 5 | AD 105 | Cai Lun presents his new way of making paper to the Chinese emperor | He made it from tree bark, hemp, rags and old fishing nets. | [Cai Lun](https://en.wikipedia.org/wiki/Cai_Lun) |
| 6 | AD 132 | Zhang Heng builds an instrument to detect distant earthquakes | Balls dropped from dragons' mouths to show the direction of the quake. | [Zhang Heng](https://en.wikipedia.org/wiki/Zhang_Heng) |
| 7 | AD 220 | The Han dynasty ends and China splits into three kingdoms | The Three Kingdoms period inspired one of China's great novels. | [Three Kingdoms](https://en.wikipedia.org/wiki/Three_Kingdoms) |
| 8 | AD 415 | The mathematician Hypatia is killed in Alexandria | She taught mathematics, astronomy and philosophy. | [Hypatia](https://en.wikipedia.org/wiki/Hypatia) |
| 9 | AD 615 | Pakal the Great becomes king of the Maya city of Palenque | He ruled for 68 years; his jade death mask is famous. | [K'inich Janaab' Pakal](https://en.wikipedia.org/wiki/K%27inich_Janaab%27_Pakal) |
| 10 | AD 751 | Arab and Chinese armies meet at the Battle of Talas | Legend says Chinese prisoners taken there spread paper-making west. | [Battle of Talas](https://en.wikipedia.org/wiki/Battle_of_Talas) |
| 11 | AD 802 | Jayavarman II declares himself king and founds the Khmer Empire | The Khmer later built Angkor Wat in today's Cambodia. | [Khmer Empire](https://en.wikipedia.org/wiki/Khmer_Empire) |
| 12 | AD 970 | Al-Azhar mosque and school is founded in Cairo | It is one of the oldest working universities in the world. | [Al-Azhar University](https://en.wikipedia.org/wiki/Al-Azhar_University) |
| 13 | 1040 | Macbeth becomes king of Scotland | Shakespeare's play is very loosely based on his life. | [Macbeth, King of Scotland](https://en.wikipedia.org/wiki/Macbeth,_King_of_Scotland) |
| 14 | 1054 | Chinese astronomers record a new star bright enough to see by day | Its remains are the Crab Nebula. | [SN 1054](https://en.wikipedia.org/wiki/SN_1054) |
| 15 | 1206 | The Delhi Sultanate is founded in northern India | Its rulers built the Qutb Minar tower in Delhi. | [Delhi Sultanate](https://en.wikipedia.org/wiki/Delhi_Sultanate) |
| 16 | 1260 | The Mamluks stop the Mongol advance at Ain Jalut | It was the first lasting defeat of a Mongol army. | [Battle of Ain Jalut](https://en.wikipedia.org/wiki/Battle_of_Ain_Jalut) |
| 17 | 1325 | The Aztecs found Tenochtitlan on an island in Lake Texcoco | Mexico City stands on the same site today. | [Tenochtitlan](https://en.wikipedia.org/wiki/Tenochtitlan) |
| 18 | 1336 | The Vijayanagara Empire is founded in southern India | Its capital at Hampi was one of the largest cities in the world. | [Vijayanagara Empire](https://en.wikipedia.org/wiki/Vijayanagara_Empire) |
| 19 | 1438 | Pachacuti becomes ruler and begins the Inca Empire's expansion | He is credited with building Machu Picchu. | [Pachacuti](https://en.wikipedia.org/wiki/Pachacuti) |
| 20 | 1500 | Pedro Alvares Cabral reaches Brazil | His landing led to Portugal's claim on Brazil. | [Pedro Álvares Cabral](https://en.wikipedia.org/wiki/Pedro_%C3%81lvares_Cabral) |

## All 164 events, by date

| Date | Event | Category | Fame |
|---|---|---|---|
| 1279 BC | [Ramesses II becomes pharaoh of Egypt](https://en.wikipedia.org/wiki/Ramesses_II) | Politics | 2 |
| 1274 BC | [Egyptians and Hittites fight the chariot battle of Kadesh](https://en.wikipedia.org/wiki/Battle_of_Kadesh) | Conflict | 3 |
| 776 BC | [The first recorded Olympic Games are held at Olympia](https://en.wikipedia.org/wiki/Ancient_Olympic_Games) | Sport | 1 |
| 753 BC | [Romulus founds the city of Rome, according to legend](https://en.wikipedia.org/wiki/Founding_of_Rome) | Culture | 1 |
| 612 BC | [The Assyrian capital Nineveh falls to the Babylonians and Medes](https://en.wikipedia.org/wiki/Battle_of_Nineveh_(612_BC)) | Conflict | 3 |
| 605 BC | [Nebuchadnezzar II becomes king of Babylon](https://en.wikipedia.org/wiki/Nebuchadnezzar_II) | Politics | 3 |
| 585 BC | [A solar eclipse halts a battle between the Lydians and the Medes](https://en.wikipedia.org/wiki/Eclipse_of_Thales) | Science | 3 |
| 551 BC | [The philosopher Confucius is born in China](https://en.wikipedia.org/wiki/Confucius) | Culture | 2 |
| 539 BC | [Cyrus the Great of Persia captures Babylon](https://en.wikipedia.org/wiki/Fall_of_Babylon) | Politics | 3 |
| 525 BC | [Persia conquers Egypt at the Battle of Pelusium](https://en.wikipedia.org/wiki/Battle_of_Pelusium_(525_BC)) | Conflict | 3 |
| 518 BC | [Darius the Great begins building Persepolis](https://en.wikipedia.org/wiki/Persepolis) | Arts | 3 |
| 509 BC | [The Romans expel their last king and found a republic](https://en.wikipedia.org/wiki/Roman_Republic) | Politics | 2 |
| 480 BC | [Spartans make their stand against Persia at Thermopylae](https://en.wikipedia.org/wiki/Battle_of_Thermopylae) | Conflict | 1 |
| 447 BC | [Work begins on the Parthenon in Athens](https://en.wikipedia.org/wiki/Parthenon) | Arts | 2 |
| 431 BC | [War breaks out between Athens and Sparta](https://en.wikipedia.org/wiki/Peloponnesian_War) | Conflict | 3 |
| 399 BC | [The philosopher Socrates is sentenced to death in Athens](https://en.wikipedia.org/wiki/Trial_of_Socrates) | Culture | 2 |
| 356 BC | [Alexander the Great is born in Macedonia](https://en.wikipedia.org/wiki/Alexander_the_Great) | Politics | 2 |
| 331 BC | [Alexander the Great founds the city of Alexandria in Egypt](https://en.wikipedia.org/wiki/Alexandria) | Culture | 2 |
| 322 BC | [The Greek philosopher Aristotle dies](https://en.wikipedia.org/wiki/Aristotle) | Science | 3 |
| 264 BC | [Rome and Carthage go to war for the first time](https://en.wikipedia.org/wiki/First_Punic_War) | Conflict | 3 |
| 218 BC | [Hannibal crosses the Alps with his war elephants](https://en.wikipedia.org/wiki/Hannibal%27s_crossing_of_the_Alps) | Conflict | 1 |
| 212 BC | [Archimedes is killed as the Romans take Syracuse](https://en.wikipedia.org/wiki/Archimedes) | Science | 2 |
| 202 BC | [Liu Bang founds the Han dynasty in China](https://en.wikipedia.org/wiki/Han_dynasty) | Politics | 2 |
| 146 BC | [The Romans destroy the city of Carthage](https://en.wikipedia.org/wiki/Third_Punic_War) | Conflict | 2 |
| 100 BC | [Gaius Julius Caesar is born into an old Roman family](https://en.wikipedia.org/wiki/Julius_Caesar) | Politics | 2 |
| 73 BC | [Spartacus leads a great slave revolt against Rome](https://en.wikipedia.org/wiki/Third_Servile_War) | Conflict | 1 |
| 55 BC | [Julius Caesar lands in Britain for the first time](https://en.wikipedia.org/wiki/Caesar%27s_invasions_of_Britain) | Conflict | 2 |
| 49 BC | [Julius Caesar crosses the Rubicon with his army](https://en.wikipedia.org/wiki/Crossing_the_Rubicon) | Politics | 1 |
| 45 BC | [Julius Caesar's new calendar comes into use](https://en.wikipedia.org/wiki/Julian_calendar) | Science | 2 |
| 30 BC | [Cleopatra, the last pharaoh of Egypt, dies](https://en.wikipedia.org/wiki/Cleopatra) | Politics | 1 |
| 27 BC | [Octavian takes the name Augustus and becomes Rome's first emperor](https://en.wikipedia.org/wiki/Augustus) | Politics | 2 |
| 19 BC | [The Roman poet Virgil dies, leaving the Aeneid unfinished](https://en.wikipedia.org/wiki/Virgil) | Arts | 3 |
| AD 9 | [Germanic tribes destroy three Roman legions in the Teutoburg Forest](https://en.wikipedia.org/wiki/Battle_of_the_Teutoburg_Forest) | Conflict | 2 |
| AD 41 | [The Roman emperor Caligula is assassinated](https://en.wikipedia.org/wiki/Caligula) | Politics | 2 |
| AD 43 | [The Roman conquest of Britain begins](https://en.wikipedia.org/wiki/Roman_conquest_of_Britain) | Conflict | 2 |
| AD 64 | [The Great Fire of Rome burns for six days](https://en.wikipedia.org/wiki/Great_Fire_of_Rome) | Disasters | 1 |
| AD 68 | [The Roman emperor Nero dies](https://en.wikipedia.org/wiki/Nero) | Politics | 2 |
| AD 70 | [Roman troops destroy the Temple in Jerusalem](https://en.wikipedia.org/wiki/Siege_of_Jerusalem_(70_CE)) | Conflict | 2 |
| AD 105 | [Cai Lun presents his new way of making paper to the Chinese emperor](https://en.wikipedia.org/wiki/Cai_Lun) | Inventions | 2 |
| AD 122 | [Work begins on Hadrian's Wall across northern Britain](https://en.wikipedia.org/wiki/Hadrian%27s_Wall) | Arts | 2 |
| AD 132 | [Zhang Heng builds an instrument to detect distant earthquakes](https://en.wikipedia.org/wiki/Zhang_Heng) | Inventions | 3 |
| AD 180 | [The emperor and philosopher Marcus Aurelius dies](https://en.wikipedia.org/wiki/Marcus_Aurelius) | Politics | 2 |
| AD 184 | [Peasants rise against the Han court in the Yellow Turban Rebellion](https://en.wikipedia.org/wiki/Yellow_Turban_Rebellion) | Conflict | 3 |
| AD 208 | [The Battle of Red Cliffs is fought on the Yangtze River](https://en.wikipedia.org/wiki/Battle_of_Red_Cliffs) | Conflict | 3 |
| AD 220 | [The Han dynasty ends and China splits into three kingdoms](https://en.wikipedia.org/wiki/Three_Kingdoms) | Politics | 3 |
| AD 224 | [Ardashir I overthrows the Parthians and founds the Sasanian Empire](https://en.wikipedia.org/wiki/Sasanian_Empire) | Politics | 3 |
| AD 260 | [The Roman emperor Valerian is captured by the Persians](https://en.wikipedia.org/wiki/Valerian_(emperor)) | Conflict | 3 |
| AD 312 | [Constantine wins the Battle of the Milvian Bridge](https://en.wikipedia.org/wiki/Battle_of_the_Milvian_Bridge) | Conflict | 3 |
| AD 313 | [The Edict of Milan grants freedom of worship in the Roman Empire](https://en.wikipedia.org/wiki/Edict_of_Milan) | Politics | 2 |
| AD 325 | [Church leaders meet at the First Council of Nicaea](https://en.wikipedia.org/wiki/First_Council_of_Nicaea) | Culture | 3 |
| AD 330 | [Constantine dedicates Constantinople as his new capital](https://en.wikipedia.org/wiki/Constantinople) | Politics | 2 |
| AD 378 | [The Goths defeat a Roman army at Adrianople](https://en.wikipedia.org/wiki/Battle_of_Adrianople) | Conflict | 3 |
| AD 395 | [The Roman Empire is divided for good into East and West](https://en.wikipedia.org/wiki/Theodosius_I) | Politics | 3 |
| AD 415 | [The mathematician Hypatia is killed in Alexandria](https://en.wikipedia.org/wiki/Hypatia) | Science | 2 |
| AD 451 | [Romans and Visigoths halt Attila the Hun in Gaul](https://en.wikipedia.org/wiki/Battle_of_the_Catalaunian_Plains) | Conflict | 3 |
| AD 455 | [The Vandals sack Rome](https://en.wikipedia.org/wiki/Sack_of_Rome_(455)) | Conflict | 3 |
| AD 476 | [The last Western Roman emperor, Romulus Augustulus, is deposed](https://en.wikipedia.org/wiki/Romulus_Augustulus) | Politics | 1 |
| AD 527 | [Justinian becomes emperor of the Eastern Roman Empire](https://en.wikipedia.org/wiki/Justinian_I) | Politics | 3 |
| AD 541 | [The Plague of Justinian breaks out in the Mediterranean](https://en.wikipedia.org/wiki/Plague_of_Justinian) | Nature | 3 |
| AD 581 | [Yang Jian founds the Sui dynasty in China](https://en.wikipedia.org/wiki/Sui_dynasty) | Politics | 3 |
| AD 597 | [Augustine arrives in Kent on a mission from the Pope](https://en.wikipedia.org/wiki/Gregorian_mission) | Culture | 3 |
| AD 604 | [Prince Shotoku issues Japan's Seventeen-article constitution](https://en.wikipedia.org/wiki/Seventeen-article_constitution) | Politics | 3 |
| AD 615 | [Pakal the Great becomes king of the Maya city of Palenque](https://en.wikipedia.org/wiki/K%27inich_Janaab%27_Pakal) | Politics | 3 |
| AD 618 | [Li Yuan takes the throne and founds the Tang dynasty](https://en.wikipedia.org/wiki/Tang_dynasty) | Politics | 2 |
| AD 622 | [Muhammad and his followers move from Mecca to Medina](https://en.wikipedia.org/wiki/Hijrah) | Culture | 2 |
| AD 632 | [The Prophet Muhammad dies in Medina](https://en.wikipedia.org/wiki/Muhammad) | Culture | 2 |
| AD 636 | [Arab armies defeat the Byzantines at the Yarmuk River](https://en.wikipedia.org/wiki/Battle_of_the_Yarmuk) | Conflict | 3 |
| AD 645 | [The Taika Reforms reshape the government of Japan](https://en.wikipedia.org/wiki/Taika_Reform) | Politics | 3 |
| AD 661 | [The Umayyad Caliphate is founded with its capital at Damascus](https://en.wikipedia.org/wiki/Umayyad_Caliphate) | Politics | 3 |
| AD 680 | [The Battle of Karbala is fought in Iraq](https://en.wikipedia.org/wiki/Battle_of_Karbala) | Culture | 3 |
| AD 710 | [Nara becomes the capital of Japan](https://en.wikipedia.org/wiki/Nara_period) | Politics | 3 |
| AD 711 | [Umayyad forces cross from Africa and begin the conquest of Spain](https://en.wikipedia.org/wiki/Umayyad_conquest_of_Hispania) | Conflict | 3 |
| AD 750 | [The Abbasids overthrow the Umayyads and take the caliphate](https://en.wikipedia.org/wiki/Abbasid_Caliphate) | Politics | 3 |
| AD 751 | [Arab and Chinese armies meet at the Battle of Talas](https://en.wikipedia.org/wiki/Battle_of_Talas) | Conflict | 3 |
| AD 793 | [Vikings raid the monastery at Lindisfarne](https://en.wikipedia.org/wiki/Lindisfarne) | Conflict | 2 |
| AD 794 | [Emperor Kanmu moves his court to Heian-kyo, today's Kyoto](https://en.wikipedia.org/wiki/Heian-ky%C5%8D) | Politics | 3 |
| AD 802 | [Jayavarman II declares himself king and founds the Khmer Empire](https://en.wikipedia.org/wiki/Khmer_Empire) | Politics | 3 |
| AD 843 | [The Treaty of Verdun splits Charlemagne's empire in three](https://en.wikipedia.org/wiki/Treaty_of_Verdun) | Politics | 3 |
| AD 863 | [Cyril and Methodius set out to bring Christianity to the Slavs](https://en.wikipedia.org/wiki/Saints_Cyril_and_Methodius) | Culture | 3 |
| AD 868 | [The Diamond Sutra is printed in China](https://en.wikipedia.org/wiki/Diamond_Sutra) | Inventions | 3 |
| AD 871 | [Alfred the Great becomes king of Wessex](https://en.wikipedia.org/wiki/Alfred_the_Great) | Politics | 2 |
| AD 910 | [Cluny Abbey is founded in Burgundy](https://en.wikipedia.org/wiki/Cluny_Abbey) | Culture | 3 |
| AD 930 | [Iceland's Althing parliament meets for the first time](https://en.wikipedia.org/wiki/Althing) | Politics | 2 |
| AD 960 | [General Zhao Kuangyin seizes the throne and starts the Song dynasty](https://en.wikipedia.org/wiki/Song_dynasty) | Politics | 3 |
| AD 962 | [Otto I is crowned emperor in Rome](https://en.wikipedia.org/wiki/Otto_the_Great) | Politics | 3 |
| AD 969 | [The Fatimids found the city of Cairo](https://en.wikipedia.org/wiki/Cairo) | Culture | 2 |
| AD 970 | [Al-Azhar mosque and school is founded in Cairo](https://en.wikipedia.org/wiki/Al-Azhar_University) | Culture | 3 |
| AD 987 | [Hugh Capet becomes king of France](https://en.wikipedia.org/wiki/Hugh_Capet) | Politics | 3 |
| AD 988 | [Vladimir the Great brings Christianity to Kievan Rus'](https://en.wikipedia.org/wiki/Christianization_of_Kievan_Rus%27) | Culture | 3 |
| 1016 | [The Danish prince Cnut becomes king of England](https://en.wikipedia.org/wiki/Cnut) | Politics | 3 |
| 1037 | [The great physician and thinker Avicenna dies](https://en.wikipedia.org/wiki/Avicenna) | Science | 2 |
| 1040 | [Macbeth becomes king of Scotland](https://en.wikipedia.org/wiki/Macbeth,_King_of_Scotland) | Politics | 2 |
| 1044 | [A Chinese military book records a formula for gunpowder](https://en.wikipedia.org/wiki/Wujing_Zongyao) | Inventions | 3 |
| 1054 | [Chinese astronomers record a new star bright enough to see by day](https://en.wikipedia.org/wiki/SN_1054) | Science | 3 |
| 1054 | [The Christian Church splits into East and West](https://en.wikipedia.org/wiki/East%E2%80%93West_Schism) | Culture | 3 |
| 1066 | [Halley's Comet appears months before the Norman invasion of England](https://en.wikipedia.org/wiki/Halley%27s_Comet) | Science | 2 |
| 1071 | [The Seljuk Turks defeat the Byzantines at Manzikert](https://en.wikipedia.org/wiki/Battle_of_Manzikert) | Conflict | 3 |
| 1086 | [The Domesday Book survey of England is completed](https://en.wikipedia.org/wiki/Domesday_Book) | Politics | 2 |
| 1088 | [The University of Bologna is founded](https://en.wikipedia.org/wiki/University_of_Bologna) | Culture | 3 |
| 1088 | [Shen Kuo describes the magnetic compass needle](https://en.wikipedia.org/wiki/Dream_Pool_Essays) | Science | 3 |
| 1095 | [Pope Urban II calls for the First Crusade](https://en.wikipedia.org/wiki/Council_of_Clermont) | Conflict | 2 |
| 1163 | [Building work begins on Notre-Dame de Paris](https://en.wikipedia.org/wiki/Notre-Dame_de_Paris) | Arts | 2 |
| 1170 | [Archbishop Thomas Becket is murdered in Canterbury Cathedral](https://en.wikipedia.org/wiki/Thomas_Becket) | Culture | 2 |
| 1173 | [Building starts on the bell tower of Pisa](https://en.wikipedia.org/wiki/Leaning_Tower_of_Pisa) | Arts | 1 |
| 1187 | [Saladin captures Jerusalem from the Crusaders](https://en.wikipedia.org/wiki/Siege_of_Jerusalem_(1187)) | Conflict | 2 |
| 1189 | [Richard the Lionheart is crowned king of England](https://en.wikipedia.org/wiki/Richard_I_of_England) | Politics | 2 |
| 1190 | [The emperor Frederick Barbarossa drowns on his way to the Crusade](https://en.wikipedia.org/wiki/Frederick_Barbarossa) | Politics | 3 |
| 1192 | [Minamoto no Yoritomo is named shogun of Japan](https://en.wikipedia.org/wiki/Minamoto_no_Yoritomo) | Politics | 3 |
| 1202 | [Fibonacci's book introduces Hindu-Arabic numerals to Europe](https://en.wikipedia.org/wiki/Liber_Abaci) | Science | 2 |
| 1204 | [Crusaders sack the Christian city of Constantinople](https://en.wikipedia.org/wiki/Sack_of_Constantinople) | Conflict | 3 |
| 1206 | [The Delhi Sultanate is founded in northern India](https://en.wikipedia.org/wiki/Delhi_Sultanate) | Politics | 3 |
| 1209 | [Scholars fleeing Oxford found the University of Cambridge](https://en.wikipedia.org/wiki/University_of_Cambridge) | Culture | 2 |
| 1227 | [Genghis Khan dies](https://en.wikipedia.org/wiki/Genghis_Khan) | Politics | 2 |
| 1242 | [Alexander Nevsky defeats the Teutonic Knights on a frozen lake](https://en.wikipedia.org/wiki/Battle_on_the_Ice) | Conflict | 3 |
| 1258 | [The Mongols sack Baghdad](https://en.wikipedia.org/wiki/Siege_of_Baghdad_(1258)) | Conflict | 2 |
| 1260 | [The Mamluks stop the Mongol advance at Ain Jalut](https://en.wikipedia.org/wiki/Battle_of_Ain_Jalut) | Conflict | 3 |
| 1265 | [Simon de Montfort calls a parliament with town representatives](https://en.wikipedia.org/wiki/Simon_de_Montfort%27s_Parliament) | Politics | 3 |
| 1267 | [Roger Bacon sends his Opus Majus to the Pope](https://en.wikipedia.org/wiki/Opus_Majus) | Science | 3 |
| 1271 | [Marco Polo sets out from Venice for China](https://en.wikipedia.org/wiki/Marco_Polo) | Exploration | 1 |
| 1271 | [Kublai Khan proclaims the Yuan dynasty in China](https://en.wikipedia.org/wiki/Yuan_dynasty) | Politics | 2 |
| 1274 | [A Mongol fleet invades Japan for the first time](https://en.wikipedia.org/wiki/Mongol_invasions_of_Japan) | Conflict | 3 |
| 1291 | [The fall of Acre ends the Crusader states in the Holy Land](https://en.wikipedia.org/wiki/Siege_of_Acre_(1291)) | Conflict | 3 |
| 1297 | [William Wallace wins the Battle of Stirling Bridge](https://en.wikipedia.org/wiki/Battle_of_Stirling_Bridge) | Conflict | 2 |
| 1299 | [Osman I founds the Ottoman Empire](https://en.wikipedia.org/wiki/Ottoman_Empire) | Politics | 2 |
| 1306 | [Robert the Bruce is crowned king of Scots](https://en.wikipedia.org/wiki/Robert_the_Bruce) | Politics | 2 |
| 1309 | [The popes move to Avignon in France](https://en.wikipedia.org/wiki/Avignon_Papacy) | Culture | 3 |
| 1314 | [Robert the Bruce defeats the English at Bannockburn](https://en.wikipedia.org/wiki/Battle_of_Bannockburn) | Conflict | 2 |
| 1314 | [The mayor of London bans football in the city](https://en.wikipedia.org/wiki/Medieval_football) | Sport | 3 |
| 1321 | [Dante, the poet of the Divine Comedy, dies in exile in Ravenna](https://en.wikipedia.org/wiki/Dante_Alighieri) | Arts | 2 |
| 1325 | [The Aztecs found Tenochtitlan on an island in Lake Texcoco](https://en.wikipedia.org/wiki/Tenochtitlan) | Culture | 2 |
| 1325 | [Ibn Battuta leaves Tangier on his travels](https://en.wikipedia.org/wiki/Ibn_Battuta) | Exploration | 2 |
| 1336 | [The Vijayanagara Empire is founded in southern India](https://en.wikipedia.org/wiki/Vijayanagara_Empire) | Politics | 3 |
| 1337 | [The Hundred Years' War between England and France begins](https://en.wikipedia.org/wiki/Hundred_Years%27_War) | Conflict | 1 |
| 1346 | [English longbowmen win the Battle of Crecy](https://en.wikipedia.org/wiki/Battle_of_Cr%C3%A9cy) | Conflict | 2 |
| 1347 | [The Black Death reaches Europe](https://en.wikipedia.org/wiki/Black_Death) | Nature | 1 |
| 1370 | [Timur makes himself ruler of the Chagatai lands](https://en.wikipedia.org/wiki/Timur) | Politics | 3 |
| 1380 | [Dmitry Donskoy defeats the Golden Horde at Kulikovo](https://en.wikipedia.org/wiki/Battle_of_Kulikovo) | Conflict | 3 |
| 1381 | [The Peasants' Revolt breaks out in England](https://en.wikipedia.org/wiki/Peasants%27_Revolt) | Politics | 2 |
| 1389 | [Serbs and Ottomans fight the Battle of Kosovo](https://en.wikipedia.org/wiki/Battle_of_Kosovo) | Conflict | 3 |
| 1392 | [The Joseon dynasty is founded in Korea](https://en.wikipedia.org/wiki/Joseon) | Politics | 3 |
| 1397 | [Denmark, Norway and Sweden join in the Kalmar Union](https://en.wikipedia.org/wiki/Kalmar_Union) | Politics | 3 |
| 1398 | [Timur's army sacks Delhi](https://en.wikipedia.org/wiki/Sack_of_Delhi_(1398)) | Conflict | 3 |
| 1400 | [Geoffrey Chaucer, author of The Canterbury Tales, dies](https://en.wikipedia.org/wiki/Geoffrey_Chaucer) | Arts | 3 |
| 1410 | [Poland and Lithuania defeat the Teutonic Knights at Grunwald](https://en.wikipedia.org/wiki/Battle_of_Grunwald) | Conflict | 3 |
| 1420 | [The Forbidden City palace in Beijing is completed](https://en.wikipedia.org/wiki/Forbidden_City) | Arts | 1 |
| 1428 | [Three city-states form the Aztec Triple Alliance](https://en.wikipedia.org/wiki/Aztec_Triple_Alliance) | Politics | 3 |
| 1431 | [Joan of Arc is burned at the stake in Rouen](https://en.wikipedia.org/wiki/Joan_of_Arc) | Politics | 1 |
| 1436 | [Brunelleschi's great dome of Florence Cathedral is completed](https://en.wikipedia.org/wiki/Florence_Cathedral) | Arts | 2 |
| 1438 | [Pachacuti becomes ruler and begins the Inca Empire's expansion](https://en.wikipedia.org/wiki/Pachacuti) | Politics | 3 |
| 1440 | [Moctezuma I becomes ruler of the Aztecs](https://en.wikipedia.org/wiki/Moctezuma_I) | Politics | 3 |
| 1446 | [King Sejong publishes the Korean alphabet, Hangul](https://en.wikipedia.org/wiki/Hangul) | Culture | 2 |
| 1452 | [Leonardo da Vinci is born near Florence](https://en.wikipedia.org/wiki/Leonardo_da_Vinci) | Arts | 1 |
| 1455 | [The Wars of the Roses begin in England](https://en.wikipedia.org/wiki/Wars_of_the_Roses) | Conflict | 2 |
| 1457 | [The Scottish parliament bans golf and football](https://en.wikipedia.org/wiki/History_of_golf) | Sport | 3 |
| 1462 | [Ivan III becomes Grand Prince of Moscow](https://en.wikipedia.org/wiki/Ivan_III_of_Russia) | Politics | 3 |
| 1467 | [The Onin War breaks out in Kyoto](https://en.wikipedia.org/wiki/%C5%8Cnin_War) | Conflict | 3 |
| 1475 | [Michelangelo is born in Tuscany](https://en.wikipedia.org/wiki/Michelangelo) | Arts | 1 |
| 1476 | [William Caxton sets up England's first printing press](https://en.wikipedia.org/wiki/William_Caxton) | Inventions | 2 |
| 1478 | [The Spanish Inquisition is established](https://en.wikipedia.org/wiki/Spanish_Inquisition) | Politics | 2 |
| 1488 | [Bartolomeu Dias sails round the southern tip of Africa](https://en.wikipedia.org/wiki/Bartolomeu_Dias) | Exploration | 2 |
| 1492 | [Granada, the last Muslim kingdom in Spain, surrenders](https://en.wikipedia.org/wiki/Fall_of_Granada) | Politics | 3 |
| 1497 | [John Cabot reaches North America on an English voyage](https://en.wikipedia.org/wiki/John_Cabot) | Exploration | 3 |
| 1498 | [Leonardo da Vinci finishes painting The Last Supper](https://en.wikipedia.org/wiki/The_Last_Supper_(Leonardo)) | Arts | 1 |
| 1500 | [Pedro Alvares Cabral reaches Brazil](https://en.wikipedia.org/wiki/Pedro_%C3%81lvares_Cabral) | Exploration | 2 |
