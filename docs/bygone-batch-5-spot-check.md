# Bygone batch 5: spot-check (BY-06)

For owner task O-02 in [bygone-backlog.md](bygone-backlog.md). Batch 5 is **186 sport, arts, culture, nature and disaster events** (1504 to 2014) in [content/bygone/batch-5.json](../content/bygone/batch-5.json); 81 of them (44%) are well-known (fame 1), which brings the bank to the number of well-known events a year of Dailies needs.

**How they were checked:** each event was drafted by Claude; `node tools/bygone-bank-check.mjs --sources` read its Wikipedia article and confirmed the year appears in it (184 of 186 first time; two links pointed at articles that don't exist and were corrected). Claude re-read every event and found nothing to change; four titles were fixed for the rules (three too long, one held the number 400) and two look-alike pairs reworded. Disasters are worded without casualty figures. All are stored to the year.

**The whole bank (final check):** 834 events, all checks pass; 229 well-known; 23% before 1500; 22% from outside Europe and the Americas. It makes **500 Dailies** with no event back within 120 days, 100 Classic sets per level, theme sets for all 11 categories, and 30 Odysseys.

The 20 below are the ones where the year is easiest to get wrong (a first performance versus a writing date, a founding versus an opening).

## The 20 to check

For each: is the **date** right, is the **event** described fairly, and does the **title** avoid giving the date away? Reply with the numbers of any that are wrong (and what to change), or "all fine".

| # | Year | Event (title) | Shown after the set (detail) | Source |
|---|---|---|---|---|
| 1 | 1532 | Machiavelli's The Prince is published | It advised rulers that it is safer to be feared than loved. | [The Prince](https://en.wikipedia.org/wiki/The_Prince) |
| 2 | 1742 | Handel's Messiah is first performed, in Dublin | Audiences still stand for its Hallelujah chorus. | [Messiah (Handel)](https://en.wikipedia.org/wiki/Messiah_(Handel)) |
| 3 | 1752 | Britain skips eleven days to switch to the Gregorian calendar | The day after 2 September was 14 September. | [Calendar (New Style) Act 1750](https://en.wikipedia.org/wiki/Calendar_(New_Style)_Act_1750) |
| 4 | 1759 | The British Museum opens to the public | It was the first free national public museum in the world. | [British Museum](https://en.wikipedia.org/wiki/British_Museum) |
| 5 | 1843 | The first commercial Christmas card is sent | Henry Cole had a thousand printed in London. | [Christmas card](https://en.wikipedia.org/wiki/Christmas_card) |
| 6 | 1859 | Big Ben first rings out over Westminster | The name belongs to the great bell, not the tower. | [Big Ben](https://en.wikipedia.org/wiki/Big_Ben) |
| 7 | 1902 | The teddy bear is invented, named after Theodore Roosevelt | The president had refused to shoot a captured bear. | [Teddy bear](https://en.wikipedia.org/wiki/Teddy_bear) |
| 8 | 1913 | India's first feature film, Raja Harishchandra, is released | Dadasaheb Phalke made it; India's top film award is named after him. | [Raja Harishchandra](https://en.wikipedia.org/wiki/Raja_Harishchandra) |
| 9 | 1922 | The BBC begins radio broadcasting | It started as a company set up by radio makers. | [BBC](https://en.wikipedia.org/wiki/BBC) |
| 10 | 1930 | The Chrysler Building is completed in New York | For a few months it was the tallest building in the world. | [Chrysler Building](https://en.wikipedia.org/wiki/Chrysler_Building) |
| 11 | 1744 | The earliest known Laws of Cricket are written down | They set the pitch at twenty-two yards, as it still is. | [Laws of Cricket](https://en.wikipedia.org/wiki/Laws_of_Cricket) |
| 12 | 1875 | The first Kentucky Derby horse race is run | It is the longest-running sporting event in the US. | [Kentucky Derby](https://en.wikipedia.org/wiki/Kentucky_Derby) |
| 13 | 1882 | The Ashes cricket rivalry is born after England lose at home | A newspaper joked that English cricket had died and been cremated. | [The Ashes](https://en.wikipedia.org/wiki/The_Ashes) |
| 14 | 1905 | New Zealand's rugby tourists are first called the All Blacks | They lost only one match on the tour. | [Original All Blacks](https://en.wikipedia.org/wiki/Original_All_Blacks) |
| 15 | 1960 | Abebe Bikila wins the Olympic marathon running barefoot | He was the first Black African to win an Olympic gold medal. | [Abebe Bikila](https://en.wikipedia.org/wiki/Abebe_Bikila) |
| 16 | 1983 | Australia II wins the America's Cup | It ended the longest winning streak in sport, held by the United States. | [1983 America's Cup](https://en.wikipedia.org/wiki/1983_America%27s_Cup) |
| 17 | 1884 | Greenwich is chosen as the prime meridian for the world | Longitude and time zones are measured from it. | [International Meridian Conference](https://en.wikipedia.org/wiki/International_Meridian_Conference) |
| 18 | 1908 | A huge explosion flattens forest at Tunguska in Siberia | A space rock probably burst in the air above it. | [Tunguska event](https://en.wikipedia.org/wiki/Tunguska_event) |
| 19 | 1953 | A great storm flood strikes the Netherlands and eastern England | The Dutch then built the Delta Works sea defences. | [North Sea flood of 1953](https://en.wikipedia.org/wiki/North_Sea_flood_of_1953) |
| 20 | 1963 | A new island, Surtsey, rises from the sea off Iceland | Scientists study how plants and animals settle there. | [Surtsey](https://en.wikipedia.org/wiki/Surtsey) |

## All 186 events, by date

| Year | Event | Category | Fame |
|---|---|---|---|
| 1504 | [Michelangelo's statue of David is unveiled in Florence](https://en.wikipedia.org/wiki/David_(Michelangelo)) | Arts | 1 |
| 1512 | [Michelangelo finishes painting the Sistine Chapel ceiling](https://en.wikipedia.org/wiki/Sistine_Chapel_ceiling) | Arts | 1 |
| 1532 | [Machiavelli's The Prince is published](https://en.wikipedia.org/wiki/The_Prince) | Culture | 2 |
| 1564 | [William Shakespeare is born in Stratford-upon-Avon](https://en.wikipedia.org/wiki/William_Shakespeare) | Arts | 1 |
| 1599 | [The Globe Theatre is built in London](https://en.wikipedia.org/wiki/Globe_Theatre) | Arts | 2 |
| 1605 | [The first part of Don Quixote is published](https://en.wikipedia.org/wiki/Don_Quixote) | Arts | 2 |
| 1611 | [The King James Bible is published](https://en.wikipedia.org/wiki/King_James_Version) | Culture | 2 |
| 1632 | [Work begins on the Taj Mahal](https://en.wikipedia.org/wiki/Taj_Mahal) | Arts | 1 |
| 1642 | [Rembrandt completes The Night Watch](https://en.wikipedia.org/wiki/The_Night_Watch) | Arts | 2 |
| 1685 | [Johann Sebastian Bach is born](https://en.wikipedia.org/wiki/Johann_Sebastian_Bach) | Arts | 2 |
| 1719 | [Daniel Defoe's Robinson Crusoe is published](https://en.wikipedia.org/wiki/Robinson_Crusoe) | Arts | 2 |
| 1726 | [Jonathan Swift's Gulliver's Travels is published](https://en.wikipedia.org/wiki/Gulliver%27s_Travels) | Arts | 2 |
| 1742 | [Handel's Messiah is first performed, in Dublin](https://en.wikipedia.org/wiki/Messiah_(Handel)) | Arts | 2 |
| 1744 | [The earliest known Laws of Cricket are written down](https://en.wikipedia.org/wiki/Laws_of_Cricket) | Sport | 3 |
| 1752 | [Britain skips eleven days to switch to the Gregorian calendar](https://en.wikipedia.org/wiki/Calendar_(New_Style)_Act_1750) | Culture | 2 |
| 1755 | [Samuel Johnson's Dictionary of the English Language is published](https://en.wikipedia.org/wiki/A_Dictionary_of_the_English_Language) | Culture | 2 |
| 1756 | [Wolfgang Amadeus Mozart is born in Salzburg](https://en.wikipedia.org/wiki/Wolfgang_Amadeus_Mozart) | Arts | 1 |
| 1759 | [The British Museum opens to the public](https://en.wikipedia.org/wiki/British_Museum) | Culture | 2 |
| 1793 | [The Louvre opens as a public museum in Paris](https://en.wikipedia.org/wiki/Louvre) | Culture | 2 |
| 1808 | [Beethoven's Fifth Symphony is first performed](https://en.wikipedia.org/wiki/Symphony_No._5_(Beethoven)) | Arts | 2 |
| 1813 | [Jane Austen's Pride and Prejudice is published](https://en.wikipedia.org/wiki/Pride_and_Prejudice) | Arts | 1 |
| 1815 | [Mount Tambora erupts in Indonesia](https://en.wikipedia.org/wiki/1815_eruption_of_Mount_Tambora) | Nature | 2 |
| 1816 | [The Year Without a Summer brings snow in June](https://en.wikipedia.org/wiki/Year_Without_a_Summer) | Nature | 2 |
| 1818 | [Mary Shelley's Frankenstein is published](https://en.wikipedia.org/wiki/Frankenstein) | Arts | 1 |
| 1823 | [William Webb Ellis runs with the ball, as the rugby legend tells](https://en.wikipedia.org/wiki/William_Webb_Ellis) | Sport | 2 |
| 1829 | [Oxford and Cambridge row the first Boat Race](https://en.wikipedia.org/wiki/The_Boat_Race) | Sport | 2 |
| 1843 | [Charles Dickens publishes A Christmas Carol](https://en.wikipedia.org/wiki/A_Christmas_Carol) | Arts | 1 |
| 1843 | [The first commercial Christmas card is sent](https://en.wikipedia.org/wiki/Christmas_card) | Culture | 2 |
| 1847 | [Charlotte Bronte's Jane Eyre is published](https://en.wikipedia.org/wiki/Jane_Eyre) | Arts | 2 |
| 1851 | [Herman Melville's Moby-Dick is published](https://en.wikipedia.org/wiki/Moby-Dick) | Arts | 2 |
| 1851 | [The Great Exhibition opens in the Crystal Palace in London](https://en.wikipedia.org/wiki/The_Great_Exhibition) | Culture | 2 |
| 1859 | [Big Ben first rings out over Westminster](https://en.wikipedia.org/wiki/Big_Ben) | Arts | 1 |
| 1863 | [The Football Association is founded in London](https://en.wikipedia.org/wiki/The_Football_Association) | Sport | 2 |
| 1865 | [Lewis Carroll's Alice's Adventures in Wonderland is published](https://en.wikipedia.org/wiki/Alice%27s_Adventures_in_Wonderland) | Arts | 1 |
| 1869 | [Tolstoy's War and Peace is published in full](https://en.wikipedia.org/wiki/War_and_Peace) | Arts | 2 |
| 1871 | [The Great Chicago Fire destroys much of the city](https://en.wikipedia.org/wiki/Great_Chicago_Fire) | Disasters | 2 |
| 1872 | [Scotland and England play the first international football match](https://en.wikipedia.org/wiki/1872_Scotland_v_England_football_match) | Sport | 2 |
| 1872 | [Yellowstone becomes the world's first national park](https://en.wikipedia.org/wiki/Yellowstone_National_Park) | Nature | 2 |
| 1874 | [The first Impressionist exhibition opens in Paris](https://en.wikipedia.org/wiki/Impressionism) | Arts | 2 |
| 1875 | [The first Kentucky Derby horse race is run](https://en.wikipedia.org/wiki/Kentucky_Derby) | Sport | 2 |
| 1877 | [Tchaikovsky's ballet Swan Lake is first performed](https://en.wikipedia.org/wiki/Swan_Lake) | Arts | 2 |
| 1877 | [The first Wimbledon tennis championship is played](https://en.wikipedia.org/wiki/1877_Wimbledon_Championship) | Sport | 1 |
| 1877 | [Australia and England play the first Test cricket match](https://en.wikipedia.org/wiki/Test_cricket) | Sport | 2 |
| 1882 | [Work begins on the Sagrada Familia in Barcelona](https://en.wikipedia.org/wiki/Sagrada_Fam%C3%ADlia) | Arts | 1 |
| 1882 | [The Ashes cricket rivalry is born after England lose at home](https://en.wikipedia.org/wiki/The_Ashes) | Sport | 2 |
| 1883 | [Robert Louis Stevenson's Treasure Island is published](https://en.wikipedia.org/wiki/Treasure_Island) | Arts | 2 |
| 1883 | [The Brooklyn Bridge opens in New York](https://en.wikipedia.org/wiki/Brooklyn_Bridge) | Arts | 2 |
| 1884 | [Greenwich is chosen as the prime meridian for the world](https://en.wikipedia.org/wiki/International_Meridian_Conference) | Science | 2 |
| 1887 | [Sherlock Holmes appears for the first time, in A Study in Scarlet](https://en.wikipedia.org/wiki/A_Study_in_Scarlet) | Arts | 1 |
| 1889 | [Vincent van Gogh paints The Starry Night](https://en.wikipedia.org/wiki/The_Starry_Night) | Arts | 1 |
| 1891 | [James Naismith invents basketball](https://en.wikipedia.org/wiki/Basketball) | Sport | 1 |
| 1893 | [Edvard Munch paints The Scream](https://en.wikipedia.org/wiki/The_Scream) | Arts | 1 |
| 1894 | [Tower Bridge opens over the Thames in London](https://en.wikipedia.org/wiki/Tower_Bridge) | Arts | 2 |
| 1895 | [William Morgan invents volleyball](https://en.wikipedia.org/wiki/Volleyball) | Sport | 2 |
| 1897 | [Bram Stoker's Dracula is published](https://en.wikipedia.org/wiki/Dracula) | Arts | 1 |
| 1900 | [L. Frank Baum's The Wonderful Wizard of Oz is published](https://en.wikipedia.org/wiki/The_Wonderful_Wizard_of_Oz) | Arts | 2 |
| 1900 | [Women compete at the Olympic Games for the first time](https://en.wikipedia.org/wiki/1900_Summer_Olympics) | Sport | 2 |
| 1902 | [Beatrix Potter's The Tale of Peter Rabbit is published](https://en.wikipedia.org/wiki/The_Tale_of_Peter_Rabbit) | Arts | 2 |
| 1902 | [The teddy bear is invented, named after Theodore Roosevelt](https://en.wikipedia.org/wiki/Teddy_bear) | Culture | 2 |
| 1902 | [Mount Pelee erupts on Martinique](https://en.wikipedia.org/wiki/1902_eruption_of_Mount_Pel%C3%A9e) | Nature | 3 |
| 1903 | [Baseball's first World Series is played](https://en.wikipedia.org/wiki/1903_World_Series) | Sport | 2 |
| 1904 | [J. M. Barrie's play Peter Pan opens in London](https://en.wikipedia.org/wiki/Peter_Pan) | Arts | 2 |
| 1905 | [New Zealand's rugby tourists are first called the All Blacks](https://en.wikipedia.org/wiki/Original_All_Blacks) | Sport | 3 |
| 1906 | [A great earthquake and fires devastate San Francisco](https://en.wikipedia.org/wiki/1906_San_Francisco_earthquake) | Nature | 1 |
| 1908 | [London hosts the Olympics and the marathon is set at its modern length](https://en.wikipedia.org/wiki/1908_Summer_Olympics) | Sport | 2 |
| 1908 | [A huge explosion flattens forest at Tunguska in Siberia](https://en.wikipedia.org/wiki/Tunguska_event) | Nature | 2 |
| 1911 | [The Mona Lisa is stolen from the Louvre](https://en.wikipedia.org/wiki/Mona_Lisa) | Arts | 1 |
| 1913 | [Stravinsky's The Rite of Spring causes uproar in Paris](https://en.wikipedia.org/wiki/The_Rite_of_Spring) | Arts | 2 |
| 1913 | [Rabindranath Tagore wins the Nobel Prize in Literature](https://en.wikipedia.org/wiki/Rabindranath_Tagore) | Arts | 2 |
| 1913 | [India's first feature film, Raja Harishchandra, is released](https://en.wikipedia.org/wiki/Raja_Harishchandra) | Arts | 2 |
| 1922 | [The BBC begins radio broadcasting](https://en.wikipedia.org/wiki/BBC) | Culture | 2 |
| 1922 | [James Joyce's Ulysses is published](https://en.wikipedia.org/wiki/Ulysses_(novel)) | Arts | 2 |
| 1923 | [The Great Kanto earthquake strikes Tokyo and Yokohama](https://en.wikipedia.org/wiki/1923_Great_Kant%C5%8D_earthquake) | Nature | 2 |
| 1924 | [The first Winter Olympics are held in Chamonix](https://en.wikipedia.org/wiki/1924_Winter_Olympics) | Sport | 2 |
| 1925 | [F. Scott Fitzgerald's The Great Gatsby is published](https://en.wikipedia.org/wiki/The_Great_Gatsby) | Arts | 1 |
| 1926 | [A. A. Milne's Winnie-the-Pooh is published](https://en.wikipedia.org/wiki/Winnie-the-Pooh_(book)) | Arts | 1 |
| 1926 | [Gertrude Ederle becomes the first woman to swim the English Channel](https://en.wikipedia.org/wiki/Gertrude_Ederle) | Sport | 2 |
| 1929 | [The first Academy Awards ceremony is held](https://en.wikipedia.org/wiki/1st_Academy_Awards) | Arts | 1 |
| 1930 | [The Chrysler Building is completed in New York](https://en.wikipedia.org/wiki/Chrysler_Building) | Arts | 2 |
| 1931 | [The statue of Christ the Redeemer is completed above Rio de Janeiro](https://en.wikipedia.org/wiki/Christ_the_Redeemer_(statue)) | Arts | 1 |
| 1932 | [England's Bodyline tactics cause uproar in Australia](https://en.wikipedia.org/wiki/Bodyline) | Sport | 2 |
| 1935 | [Parker Brothers begins selling the board game Monopoly](https://en.wikipedia.org/wiki/Monopoly_(game)) | Culture | 1 |
| 1937 | [Disney releases Snow White and the Seven Dwarfs](https://en.wikipedia.org/wiki/Snow_White_and_the_Seven_Dwarfs_(1937_film)) | Arts | 1 |
| 1937 | [J. R. R. Tolkien's The Hobbit is published](https://en.wikipedia.org/wiki/The_Hobbit) | Arts | 1 |
| 1938 | [Superman appears for the first time, in Action Comics](https://en.wikipedia.org/wiki/Superman) | Arts | 1 |
| 1939 | [The film The Wizard of Oz is released](https://en.wikipedia.org/wiki/The_Wizard_of_Oz_(1939_film)) | Arts | 1 |
| 1941 | [Orson Welles's Citizen Kane is released](https://en.wikipedia.org/wiki/Citizen_Kane) | Arts | 2 |
| 1945 | [George Orwell's Animal Farm is published](https://en.wikipedia.org/wiki/Animal_Farm) | Arts | 1 |
| 1946 | [The bikini swimsuit is introduced in Paris](https://en.wikipedia.org/wiki/Bikini) | Culture | 2 |
| 1947 | [Anne Frank's diary is published](https://en.wikipedia.org/wiki/The_Diary_of_a_Young_Girl) | Culture | 1 |
| 1948 | [The National Health Service is founded in Britain](https://en.wikipedia.org/wiki/National_Health_Service) | Politics | 1 |
| 1948 | [London hosts the Austerity Olympics after the war](https://en.wikipedia.org/wiki/1948_Summer_Olympics) | Sport | 2 |
| 1950 | [The Peanuts comic strip first appears](https://en.wikipedia.org/wiki/Peanuts) | Arts | 2 |
| 1950 | [Uruguay stun Brazil at the Maracana to win the World Cup](https://en.wikipedia.org/wiki/Uruguay_v_Brazil_(1950_FIFA_World_Cup)) | Sport | 2 |
| 1950 | [The first Formula One World Championship race is held at Silverstone](https://en.wikipedia.org/wiki/1950_British_Grand_Prix) | Sport | 2 |
| 1952 | [Agatha Christie's play The Mousetrap opens in London](https://en.wikipedia.org/wiki/The_Mousetrap) | Arts | 2 |
| 1952 | [The Great Smog covers London for five days](https://en.wikipedia.org/wiki/Great_Smog_of_London) | Disasters | 2 |
| 1953 | [A great storm flood strikes the Netherlands and eastern England](https://en.wikipedia.org/wiki/North_Sea_flood_of_1953) | Nature | 3 |
| 1954 | [The first volume of The Lord of the Rings is published](https://en.wikipedia.org/wiki/The_Lord_of_the_Rings) | Arts | 1 |
| 1954 | [Akira Kurosawa's Seven Samurai is released](https://en.wikipedia.org/wiki/Seven_Samurai) | Arts | 2 |
| 1954 | [Bill Haley records Rock Around the Clock](https://en.wikipedia.org/wiki/Rock_Around_the_Clock) | Arts | 2 |
| 1955 | [Disneyland opens in California](https://en.wikipedia.org/wiki/Disneyland) | Culture | 1 |
| 1955 | [Ray Kroc opens his first McDonald's restaurant](https://en.wikipedia.org/wiki/McDonald%27s) | Culture | 1 |
| 1956 | [Elvis Presley has his first number one hit, Heartbreak Hotel](https://en.wikipedia.org/wiki/Heartbreak_Hotel) | Arts | 1 |
| 1956 | [The first Eurovision Song Contest is held](https://en.wikipedia.org/wiki/Eurovision_Song_Contest_1956) | Arts | 2 |
| 1956 | [Real Madrid win the first European Cup final](https://en.wikipedia.org/wiki/1956_European_Cup_final) | Sport | 2 |
| 1959 | [The Barbie doll goes on sale](https://en.wikipedia.org/wiki/Barbie) | Culture | 1 |
| 1960 | [Abebe Bikila wins the Olympic marathon running barefoot](https://en.wikipedia.org/wiki/Abebe_Bikila) | Sport | 2 |
| 1960 | [The strongest earthquake ever recorded strikes Chile](https://en.wikipedia.org/wiki/1960_Valdivia_earthquake) | Nature | 2 |
| 1962 | [Dr. No, the first James Bond film, is released](https://en.wikipedia.org/wiki/Dr._No_(film)) | Arts | 1 |
| 1962 | [The Beatles release their first single, Love Me Do](https://en.wikipedia.org/wiki/Love_Me_Do) | Arts | 2 |
| 1963 | [Doctor Who is first shown on BBC television](https://en.wikipedia.org/wiki/Doctor_Who) | Arts | 1 |
| 1963 | [A new island, Surtsey, rises from the sea off Iceland](https://en.wikipedia.org/wiki/Surtsey) | Nature | 3 |
| 1964 | [Cassius Clay beats Sonny Liston to become world heavyweight champion](https://en.wikipedia.org/wiki/Muhammad_Ali_vs._Sonny_Liston) | Sport | 1 |
| 1965 | [The film The Sound of Music is released](https://en.wikipedia.org/wiki/The_Sound_of_Music_(film)) | Arts | 2 |
| 1966 | [Star Trek is first shown on television](https://en.wikipedia.org/wiki/Star_Trek:_The_Original_Series) | Arts | 1 |
| 1966 | [England win the football World Cup at Wembley](https://en.wikipedia.org/wiki/1966_FIFA_World_Cup_final) | Sport | 1 |
| 1967 | [The Beatles release Sgt. Pepper's Lonely Hearts Club Band](https://en.wikipedia.org/wiki/Sgt._Pepper%27s_Lonely_Hearts_Club_Band) | Arts | 2 |
| 1967 | [The first Super Bowl is played](https://en.wikipedia.org/wiki/Super_Bowl_I) | Sport | 1 |
| 1968 | [Bob Beamon's long jump smashes the world record in Mexico City](https://en.wikipedia.org/wiki/Bob_Beamon) | Sport | 2 |
| 1969 | [The Woodstock music festival is held in New York State](https://en.wikipedia.org/wiki/Woodstock) | Arts | 1 |
| 1969 | [Sesame Street is first shown on television](https://en.wikipedia.org/wiki/Sesame_Street) | Arts | 1 |
| 1970 | [The Beatles break up](https://en.wikipedia.org/wiki/Breakup_of_the_Beatles) | Arts | 1 |
| 1970 | [Pele wins his third World Cup as Brazil beat Italy](https://en.wikipedia.org/wiki/1970_FIFA_World_Cup_final) | Sport | 1 |
| 1971 | [The first Starbucks opens in Seattle](https://en.wikipedia.org/wiki/Starbucks) | Culture | 1 |
| 1972 | [Bobby Fischer beats Boris Spassky for the world chess title](https://en.wikipedia.org/wiki/World_Chess_Championship_1972) | Culture | 2 |
| 1972 | [Mark Spitz wins seven Olympic swimming golds at one Games](https://en.wikipedia.org/wiki/Mark_Spitz) | Sport | 2 |
| 1973 | [Billie Jean King beats Bobby Riggs in the Battle of the Sexes](https://en.wikipedia.org/wiki/Battle_of_the_Sexes_(tennis)) | Sport | 1 |
| 1974 | [ABBA wins the Eurovision Song Contest with Waterloo](https://en.wikipedia.org/wiki/Waterloo_(ABBA_song)) | Arts | 1 |
| 1974 | [Muhammad Ali beats George Foreman in the Rumble in the Jungle](https://en.wikipedia.org/wiki/The_Rumble_in_the_Jungle) | Sport | 1 |
| 1975 | [Steven Spielberg's Jaws is released](https://en.wikipedia.org/wiki/Jaws_(film)) | Arts | 1 |
| 1975 | [Arthur Ashe becomes the first Black man to win Wimbledon](https://en.wikipedia.org/wiki/Arthur_Ashe) | Sport | 2 |
| 1976 | [Nadia Comaneci scores the first perfect ten in Olympic gymnastics](https://en.wikipedia.org/wiki/Nadia_Com%C4%83neci) | Sport | 1 |
| 1977 | [Star Wars is released in cinemas](https://en.wikipedia.org/wiki/Star_Wars_(film)) | Arts | 1 |
| 1977 | [Elvis Presley dies at his home, Graceland](https://en.wikipedia.org/wiki/Elvis_Presley) | Arts | 1 |
| 1977 | [The Pompidou Centre opens in Paris](https://en.wikipedia.org/wiki/Centre_Pompidou) | Arts | 3 |
| 1979 | [A nuclear reactor partly melts down at Three Mile Island](https://en.wikipedia.org/wiki/Three_Mile_Island_accident) | Disasters | 2 |
| 1980 | [John Lennon is shot dead in New York](https://en.wikipedia.org/wiki/Murder_of_John_Lennon) | Arts | 1 |
| 1980 | [The arcade game Pac-Man is released in Japan](https://en.wikipedia.org/wiki/Pac-Man) | Culture | 1 |
| 1980 | [US college players beat the Soviet Union in the Miracle on Ice](https://en.wikipedia.org/wiki/Miracle_on_Ice) | Sport | 2 |
| 1981 | [The first London Marathon is run](https://en.wikipedia.org/wiki/London_Marathon) | Sport | 2 |
| 1982 | [Michael Jackson releases Thriller](https://en.wikipedia.org/wiki/Thriller_(album)) | Arts | 1 |
| 1983 | [India win the Cricket World Cup at Lord's](https://en.wikipedia.org/wiki/1983_Cricket_World_Cup_final) | Sport | 1 |
| 1983 | [Australia II wins the America's Cup](https://en.wikipedia.org/wiki/1983_America%27s_Cup) | Sport | 2 |
| 1984 | [Alexey Pajitnov creates Tetris in Moscow](https://en.wikipedia.org/wiki/Tetris) | Culture | 1 |
| 1984 | [Carl Lewis wins four Olympic gold medals in Los Angeles](https://en.wikipedia.org/wiki/Carl_Lewis) | Sport | 2 |
| 1984 | [A gas leak from a chemical plant strikes Bhopal in India](https://en.wikipedia.org/wiki/Bhopal_disaster) | Disasters | 2 |
| 1985 | [The Live Aid concerts raise money for famine relief](https://en.wikipedia.org/wiki/Live_Aid) | Arts | 1 |
| 1985 | [Boris Becker wins Wimbledon aged seventeen](https://en.wikipedia.org/wiki/Boris_Becker) | Sport | 2 |
| 1985 | [A powerful earthquake strikes Mexico City](https://en.wikipedia.org/wiki/1985_Mexico_City_earthquake) | Nature | 2 |
| 1986 | [Maradona scores the Hand of God goal against England](https://en.wikipedia.org/wiki/Argentina_v_England_(1986_FIFA_World_Cup)) | Sport | 1 |
| 1989 | [The glass pyramid at the Louvre opens](https://en.wikipedia.org/wiki/Louvre_Pyramid) | Arts | 2 |
| 1989 | [The Simpsons is first shown as a full series](https://en.wikipedia.org/wiki/The_Simpsons) | Arts | 1 |
| 1989 | [The tanker Exxon Valdez spills oil off Alaska](https://en.wikipedia.org/wiki/Exxon_Valdez_oil_spill) | Disasters | 2 |
| 1991 | [Mount Pinatubo erupts in the Philippines](https://en.wikipedia.org/wiki/1991_eruption_of_Mount_Pinatubo) | Nature | 2 |
| 1992 | [The American Dream Team plays basketball at the Barcelona Olympics](https://en.wikipedia.org/wiki/1992_United_States_men%27s_Olympic_basketball_team) | Sport | 2 |
| 1993 | [Jurassic Park is released in cinemas](https://en.wikipedia.org/wiki/Jurassic_Park_(film)) | Arts | 1 |
| 1994 | [Friends is first shown on television](https://en.wikipedia.org/wiki/Friends) | Arts | 1 |
| 1994 | [Ayrton Senna is killed racing at Imola](https://en.wikipedia.org/wiki/Ayrton_Senna) | Sport | 1 |
| 1995 | [Toy Story, the first fully computer-animated feature film, is released](https://en.wikipedia.org/wiki/Toy_Story) | Arts | 1 |
| 1995 | [Mandela presents the Rugby World Cup to South Africa's captain](https://en.wikipedia.org/wiki/1995_Rugby_World_Cup_final) | Sport | 1 |
| 1996 | [The first Pokemon games are released in Japan](https://en.wikipedia.org/wiki/Pok%C3%A9mon_Red_and_Blue) | Culture | 1 |
| 1996 | [Muhammad Ali lights the Olympic flame in Atlanta](https://en.wikipedia.org/wiki/1996_Summer_Olympics) | Sport | 2 |
| 1997 | [The Guggenheim Museum opens in Bilbao](https://en.wikipedia.org/wiki/Guggenheim_Museum_Bilbao) | Arts | 3 |
| 1997 | [Tiger Woods wins the Masters by twelve shots](https://en.wikipedia.org/wiki/1997_Masters_Tournament) | Sport | 1 |
| 1998 | [France win the World Cup on home soil](https://en.wikipedia.org/wiki/1998_FIFA_World_Cup_final) | Sport | 2 |
| 1999 | [The United States win the Women's World Cup before a record crowd](https://en.wikipedia.org/wiki/1999_FIFA_Women%27s_World_Cup_final) | Sport | 2 |
| 2000 | [Cathy Freeman wins Olympic gold on the track in Sydney](https://en.wikipedia.org/wiki/Cathy_Freeman) | Sport | 2 |
| 2001 | [The first Lord of the Rings film is released](https://en.wikipedia.org/wiki/The_Lord_of_the_Rings:_The_Fellowship_of_the_Ring) | Arts | 1 |
| 2002 | [Japan and South Korea host the first World Cup in Asia](https://en.wikipedia.org/wiki/2002_FIFA_World_Cup) | Sport | 2 |
| 2003 | [Jonny Wilkinson's drop goal wins England the Rugby World Cup](https://en.wikipedia.org/wiki/2003_Rugby_World_Cup_final) | Sport | 2 |
| 2005 | [Liverpool come back from three goals down to win in Istanbul](https://en.wikipedia.org/wiki/2005_UEFA_Champions_League_final) | Sport | 2 |
| 2008 | [Iron Man is released, starting the Marvel films](https://en.wikipedia.org/wiki/Iron_Man_(2008_film)) | Arts | 2 |
| 2008 | [Michael Phelps wins eight gold medals at the Beijing Olympics](https://en.wikipedia.org/wiki/Michael_Phelps) | Sport | 1 |
| 2009 | [James Cameron's Avatar is released](https://en.wikipedia.org/wiki/Avatar_(2009_film)) | Arts | 1 |
| 2009 | [Michael Jackson dies in Los Angeles](https://en.wikipedia.org/wiki/Death_of_Michael_Jackson) | Arts | 1 |
| 2010 | [The Burj Khalifa opens in Dubai](https://en.wikipedia.org/wiki/Burj_Khalifa) | Arts | 1 |
| 2010 | [South Africa hosts the first World Cup in Africa](https://en.wikipedia.org/wiki/2010_FIFA_World_Cup) | Sport | 1 |
| 2010 | [An Icelandic volcano's ash cloud grounds flights across Europe](https://en.wikipedia.org/wiki/2010_eruptions_of_Eyjafjallaj%C3%B6kull) | Nature | 1 |
| 2010 | [A major earthquake strikes Haiti](https://en.wikipedia.org/wiki/2010_Haiti_earthquake) | Nature | 2 |
| 2010 | [The Deepwater Horizon oil rig explodes in the Gulf of Mexico](https://en.wikipedia.org/wiki/Deepwater_Horizon_explosion) | Disasters | 2 |
| 2011 | [Sachin Tendulkar's India win cricket's World Cup at home in Mumbai](https://en.wikipedia.org/wiki/2011_Cricket_World_Cup_final) | Sport | 1 |
| 2012 | [Psy's Gangnam Style becomes a worldwide hit](https://en.wikipedia.org/wiki/Gangnam_Style) | Arts | 1 |
| 2012 | [London hosts the Olympic Games for the third time](https://en.wikipedia.org/wiki/2012_Summer_Olympics) | Sport | 1 |
| 2013 | [Disney's Frozen is released](https://en.wikipedia.org/wiki/Frozen_(2013_film)) | Arts | 1 |
| 2014 | [Germany beat hosts Brazil by seven goals to one in the World Cup](https://en.wikipedia.org/wiki/Brazil_v_Germany_(2014_FIFA_World_Cup)) | Sport | 1 |
