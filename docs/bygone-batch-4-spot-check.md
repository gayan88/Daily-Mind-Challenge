# Bygone batch 4: spot-check (BY-05)

For owner task O-02 in [bygone-backlog.md](bygone-backlog.md). Batch 4 is **170 exploration, space and politics events** (1513 to 2015) in [content/bygone/batch-4.json](../content/bygone/batch-4.json); 59 of them (35%) are well-known (fame 1), as the bank needs more of those.

**How they were checked:** each event was drafted by Claude; `node tools/bygone-bank-check.mjs --sources` read its Wikipedia article and confirmed the year appears in it (169 of 170 first time; Mandela's inauguration pointed at an article that doesn't exist, so it now uses Nelson Mandela's). Claude then re-read every event and fixed one detail: Drake was the first *Englishman* to sail around the world (Elcano, finishing Magellan's voyage, was first). Three titles were shortened and two look-alike pairs reworded (the two Mariana Trench dives; British and American votes for women). Wars and disasters are worded without casualty figures. All are stored to the year.

The 20 below lean towards events outside Europe and dates that are easy to mix up (a founding versus a first landing, a declaration versus independence).

## The 20 to check

For each: is the **date** right, is the **event** described fairly, and does the **title** avoid giving the date away? Reply with the numbers of any that are wrong (and what to change), or "all fine".

| # | Year | Event (title) | Shown after the set (detail) | Source |
|---|---|---|---|---|
| 1 | 1513 | Balboa becomes the first European to see the Pacific from the Americas | He crossed the Isthmus of Panama and claimed the ocean for Spain. | [Vasco Núñez de Balboa](https://en.wikipedia.org/wiki/Vasco_N%C3%BA%C3%B1ez_de_Balboa) |
| 2 | 1606 | Willem Janszoon makes the first recorded European landing in Australia | He sailed the Duyfken along Cape York in the north. | [Willem Janszoon](https://en.wikipedia.org/wiki/Willem_Janszoon) |
| 3 | 1626 | The Dutch buy Manhattan Island from the Lenape people | Their town of New Amsterdam later became New York. | [New Amsterdam](https://en.wikipedia.org/wiki/New_Amsterdam) |
| 4 | 1820 | Explorers sight the continent of Antarctica for the first time | Russian, British and American sailors all saw it within a year. | [Antarctica](https://en.wikipedia.org/wiki/Antarctica) |
| 5 | 1858 | John Speke reaches Lake Victoria, a source of the Nile | Other explorers doubted him for years. | [John Hanning Speke](https://en.wikipedia.org/wiki/John_Hanning_Speke) |
| 6 | 1958 | The submarine Nautilus passes under the North Pole | It sailed beneath the Arctic ice from Alaska to the Atlantic. | [USS Nautilus (SSN-571)](https://en.wikipedia.org/wiki/USS_Nautilus_(SSN-571)) |
| 7 | 1966 | Luna 9 makes the first soft landing on the Moon | It sent back the first pictures from the Moon's surface. | [Luna 9](https://en.wikipedia.org/wiki/Luna_9) |
| 8 | 2013 | China lands the Chang'e 3 probe and its Yutu rover on the Moon | It was the first soft landing on the Moon in nearly forty years. | [Chang'e 3](https://en.wikipedia.org/wiki/Chang%27e_3) |
| 9 | 1526 | Babur wins the Battle of Panipat and founds the Mughal Empire | His descendants built the Taj Mahal. | [First Battle of Panipat](https://en.wikipedia.org/wiki/First_Battle_of_Panipat) |
| 10 | 1600 | Tokugawa Ieyasu wins the Battle of Sekigahara | The victory made his family masters of Japan. | [Battle of Sekigahara](https://en.wikipedia.org/wiki/Battle_of_Sekigahara) |
| 11 | 1720 | The South Sea Bubble bursts | Thousands lost their savings when the company's shares collapsed. | [South Sea Company](https://en.wikipedia.org/wiki/South_Sea_Company) |
| 12 | 1791 | Enslaved people in Haiti rise up in revolt | The revolution created the first state founded by formerly enslaved people. | [Haitian Revolution](https://en.wikipedia.org/wiki/Haitian_Revolution) |
| 13 | 1810 | Father Hidalgo's Cry of Dolores starts Mexico's war of independence | Mexico celebrates it every year on Independence Day. | [Cry of Dolores](https://en.wikipedia.org/wiki/Cry_of_Dolores) |
| 14 | 1819 | Stamford Raffles founds modern Singapore as a trading post | It grew into one of the world's busiest ports. | [Founding of modern Singapore](https://en.wikipedia.org/wiki/Founding_of_modern_Singapore) |
| 15 | 1867 | Canada becomes a self-governing country | Canada Day on 1 July marks the event. | [Canadian Confederation](https://en.wikipedia.org/wiki/Canadian_Confederation) |
| 16 | 1884 | European powers meet in Berlin to divide up Africa | No Africans were invited. | [Berlin Conference](https://en.wikipedia.org/wiki/Berlin_Conference) |
| 17 | 1912 | Puyi, the last Emperor of China, abdicates | He was six years old. | [Puyi](https://en.wikipedia.org/wiki/Puyi) |
| 18 | 1923 | Mustafa Kemal Ataturk proclaims the Republic of Turkey | Ataturk means father of the Turks. | [Mustafa Kemal Atatürk](https://en.wikipedia.org/wiki/Mustafa_Kemal_Atat%C3%BCrk) |
| 19 | 1960 | Nigeria becomes independent from Britain | Seventeen African countries became independent that year. | [Independence Day (Nigeria)](https://en.wikipedia.org/wiki/Independence_Day_(Nigeria)) |
| 20 | 1980 | The Solidarity trade union is founded in Poland | Its leader, Lech Walesa, later became president. | [Solidarity (Polish trade union)](https://en.wikipedia.org/wiki/Solidarity_(Polish_trade_union)) |

## All 170 events, by date

| Year | Event | Category | Fame |
|---|---|---|---|
| 1513 | [Balboa becomes the first European to see the Pacific from the Americas](https://en.wikipedia.org/wiki/Vasco_N%C3%BA%C3%B1ez_de_Balboa) | Exploration | 2 |
| 1519 | [Hernan Cortes lands in Mexico](https://en.wikipedia.org/wiki/Spanish_conquest_of_the_Aztec_Empire) | Conflict | 2 |
| 1521 | [The Aztec capital Tenochtitlan falls to the Spanish](https://en.wikipedia.org/wiki/Fall_of_Tenochtitlan) | Conflict | 2 |
| 1526 | [Babur wins the Battle of Panipat and founds the Mughal Empire](https://en.wikipedia.org/wiki/First_Battle_of_Panipat) | Conflict | 2 |
| 1532 | [Francisco Pizarro captures the Inca emperor Atahualpa](https://en.wikipedia.org/wiki/Battle_of_Cajamarca) | Conflict | 2 |
| 1534 | [Jacques Cartier sails into the Gulf of Saint Lawrence](https://en.wikipedia.org/wiki/Jacques_Cartier) | Exploration | 3 |
| 1534 | [Henry VIII makes himself head of the Church of England](https://en.wikipedia.org/wiki/Act_of_Supremacy) | Politics | 1 |
| 1536 | [Anne Boleyn, Henry VIII's second wife, is beheaded](https://en.wikipedia.org/wiki/Anne_Boleyn) | Politics | 1 |
| 1547 | [Ivan the Terrible is crowned the first Tsar of Russia](https://en.wikipedia.org/wiki/Ivan_the_Terrible) | Politics | 2 |
| 1558 | [Elizabeth I becomes Queen of England](https://en.wikipedia.org/wiki/Elizabeth_I) | Politics | 1 |
| 1571 | [A Christian fleet defeats the Ottomans at Lepanto](https://en.wikipedia.org/wiki/Battle_of_Lepanto) | Conflict | 3 |
| 1577 | [Francis Drake sets out on his voyage around the world](https://en.wikipedia.org/wiki/Francis_Drake%27s_circumnavigation) | Exploration | 2 |
| 1585 | [English settlers found the Roanoke colony in America](https://en.wikipedia.org/wiki/Roanoke_Colony) | Exploration | 2 |
| 1587 | [Mary, Queen of Scots, is executed](https://en.wikipedia.org/wiki/Mary,_Queen_of_Scots) | Politics | 2 |
| 1600 | [The East India Company is founded in London](https://en.wikipedia.org/wiki/East_India_Company) | Politics | 2 |
| 1600 | [Tokugawa Ieyasu wins the Battle of Sekigahara](https://en.wikipedia.org/wiki/Battle_of_Sekigahara) | Conflict | 3 |
| 1605 | [Guy Fawkes is caught guarding gunpowder under Parliament](https://en.wikipedia.org/wiki/Gunpowder_Plot) | Politics | 1 |
| 1606 | [Willem Janszoon makes the first recorded European landing in Australia](https://en.wikipedia.org/wiki/Willem_Janszoon) | Exploration | 3 |
| 1607 | [English settlers found Jamestown in Virginia](https://en.wikipedia.org/wiki/Jamestown,_Virginia) | Exploration | 2 |
| 1608 | [Samuel de Champlain founds Quebec City](https://en.wikipedia.org/wiki/Quebec_City) | Exploration | 3 |
| 1618 | [The Thirty Years' War breaks out in central Europe](https://en.wikipedia.org/wiki/Thirty_Years%27_War) | Conflict | 2 |
| 1626 | [The Dutch buy Manhattan Island from the Lenape people](https://en.wikipedia.org/wiki/New_Amsterdam) | Politics | 2 |
| 1642 | [Abel Tasman reaches Tasmania and New Zealand](https://en.wikipedia.org/wiki/Abel_Tasman) | Exploration | 3 |
| 1642 | [Civil war breaks out between King Charles I and Parliament](https://en.wikipedia.org/wiki/English_Civil_War) | Conflict | 2 |
| 1649 | [King Charles I of England is beheaded](https://en.wikipedia.org/wiki/Execution_of_Charles_I) | Politics | 1 |
| 1660 | [Charles II returns and the monarchy is restored](https://en.wikipedia.org/wiki/Charles_II_of_England) | Politics | 2 |
| 1683 | [The Ottoman siege of Vienna is broken](https://en.wikipedia.org/wiki/Battle_of_Vienna) | Conflict | 3 |
| 1688 | [William and Mary take the throne in the Glorious Revolution](https://en.wikipedia.org/wiki/Glorious_Revolution) | Politics | 2 |
| 1707 | [England and Scotland unite as Great Britain](https://en.wikipedia.org/wiki/Acts_of_Union_1707) | Politics | 2 |
| 1720 | [The South Sea Bubble bursts](https://en.wikipedia.org/wiki/South_Sea_Company) | Politics | 2 |
| 1746 | [The Jacobites are defeated at Culloden](https://en.wikipedia.org/wiki/Battle_of_Culloden) | Conflict | 2 |
| 1757 | [Robert Clive wins the Battle of Plassey](https://en.wikipedia.org/wiki/Battle_of_Plassey) | Conflict | 3 |
| 1762 | [Catherine the Great becomes Empress of Russia](https://en.wikipedia.org/wiki/Catherine_the_Great) | Politics | 1 |
| 1773 | [Protesters throw tea into Boston Harbor](https://en.wikipedia.org/wiki/Boston_Tea_Party) | Politics | 1 |
| 1775 | [The American Revolutionary War begins at Lexington and Concord](https://en.wikipedia.org/wiki/Battles_of_Lexington_and_Concord) | Conflict | 2 |
| 1779 | [Captain James Cook is killed in Hawaii](https://en.wikipedia.org/wiki/James_Cook) | Exploration | 2 |
| 1781 | [The British army surrenders at Yorktown](https://en.wikipedia.org/wiki/Siege_of_Yorktown) | Conflict | 2 |
| 1787 | [The United States Constitution is signed in Philadelphia](https://en.wikipedia.org/wiki/Constitution_of_the_United_States) | Politics | 2 |
| 1788 | [The First Fleet of convicts arrives at Sydney Cove](https://en.wikipedia.org/wiki/First_Fleet) | Exploration | 2 |
| 1789 | [George Washington becomes the first President of the United States](https://en.wikipedia.org/wiki/George_Washington) | Politics | 1 |
| 1791 | [Enslaved people in Haiti rise up in revolt](https://en.wikipedia.org/wiki/Haitian_Revolution) | Politics | 2 |
| 1793 | [King Louis XVI of France is executed by guillotine](https://en.wikipedia.org/wiki/Execution_of_Louis_XVI) | Politics | 1 |
| 1799 | [Napoleon Bonaparte seizes power in France](https://en.wikipedia.org/wiki/Coup_of_18_Brumaire) | Politics | 2 |
| 1803 | [The United States buys Louisiana from France](https://en.wikipedia.org/wiki/Louisiana_Purchase) | Politics | 2 |
| 1804 | [Lewis and Clark set off to explore the American West](https://en.wikipedia.org/wiki/Lewis_and_Clark_Expedition) | Exploration | 2 |
| 1804 | [Napoleon crowns himself Emperor of the French](https://en.wikipedia.org/wiki/Coronation_of_Napoleon) | Politics | 1 |
| 1805 | [Nelson's fleet wins the Battle of Trafalgar](https://en.wikipedia.org/wiki/Battle_of_Trafalgar) | Conflict | 1 |
| 1810 | [Father Hidalgo's Cry of Dolores starts Mexico's war of independence](https://en.wikipedia.org/wiki/Cry_of_Dolores) | Politics | 2 |
| 1812 | [Napoleon invades Russia](https://en.wikipedia.org/wiki/French_invasion_of_Russia) | Conflict | 1 |
| 1819 | [Stamford Raffles founds modern Singapore as a trading post](https://en.wikipedia.org/wiki/Founding_of_modern_Singapore) | Politics | 2 |
| 1820 | [Explorers sight the continent of Antarctica for the first time](https://en.wikipedia.org/wiki/Antarctica) | Exploration | 3 |
| 1821 | [Napoleon dies in exile on the island of Saint Helena](https://en.wikipedia.org/wiki/Napoleon) | Politics | 2 |
| 1822 | [Brazil declares independence from Portugal](https://en.wikipedia.org/wiki/Independence_of_Brazil) | Politics | 2 |
| 1833 | [Britain passes a law abolishing slavery in most of its empire](https://en.wikipedia.org/wiki/Slavery_Abolition_Act_1833) | Politics | 2 |
| 1839 | [The First Opium War breaks out between Britain and China](https://en.wikipedia.org/wiki/First_Opium_War) | Conflict | 2 |
| 1842 | [China hands Hong Kong to Britain in the Treaty of Nanking](https://en.wikipedia.org/wiki/Treaty_of_Nanking) | Politics | 2 |
| 1845 | [The Great Famine begins in Ireland](https://en.wikipedia.org/wiki/Great_Famine_(Ireland)) | Nature | 2 |
| 1848 | [Marx and Engels publish The Communist Manifesto](https://en.wikipedia.org/wiki/The_Communist_Manifesto) | Politics | 1 |
| 1853 | [Commodore Perry's black ships arrive in Japan](https://en.wikipedia.org/wiki/Perry_Expedition) | Politics | 2 |
| 1854 | [The Charge of the Light Brigade takes place in the Crimean War](https://en.wikipedia.org/wiki/Charge_of_the_Light_Brigade) | Conflict | 2 |
| 1855 | [David Livingstone sees the Victoria Falls](https://en.wikipedia.org/wiki/Victoria_Falls) | Exploration | 2 |
| 1857 | [Indian soldiers rise against the East India Company](https://en.wikipedia.org/wiki/Indian_Rebellion_of_1857) | Conflict | 2 |
| 1858 | [John Speke reaches Lake Victoria, a source of the Nile](https://en.wikipedia.org/wiki/John_Hanning_Speke) | Exploration | 3 |
| 1861 | [The American Civil War begins at Fort Sumter](https://en.wikipedia.org/wiki/Battle_of_Fort_Sumter) | Conflict | 1 |
| 1863 | [Abraham Lincoln issues the Emancipation Proclamation](https://en.wikipedia.org/wiki/Emancipation_Proclamation) | Politics | 1 |
| 1865 | [Abraham Lincoln is assassinated at Ford's Theatre](https://en.wikipedia.org/wiki/Assassination_of_Abraham_Lincoln) | Politics | 1 |
| 1867 | [Canada becomes a self-governing country](https://en.wikipedia.org/wiki/Canadian_Confederation) | Politics | 2 |
| 1867 | [The United States buys Alaska from Russia](https://en.wikipedia.org/wiki/Alaska_Purchase) | Politics | 2 |
| 1871 | [Henry Stanley finds David Livingstone: Dr Livingstone, I presume?](https://en.wikipedia.org/wiki/Henry_Morton_Stanley) | Exploration | 1 |
| 1871 | [The German Empire is proclaimed at Versailles](https://en.wikipedia.org/wiki/Proclamation_of_the_German_Empire) | Politics | 2 |
| 1876 | [Custer's Last Stand: the Lakota and Cheyenne win at the Little Bighorn](https://en.wikipedia.org/wiki/Battle_of_the_Little_Bighorn) | Conflict | 1 |
| 1879 | [The Zulu army defeats the British at Isandlwana](https://en.wikipedia.org/wiki/Battle_of_Isandlwana) | Conflict | 2 |
| 1884 | [European powers meet in Berlin to divide up Africa](https://en.wikipedia.org/wiki/Berlin_Conference) | Politics | 2 |
| 1896 | [Ethiopia defeats an Italian army at Adwa](https://en.wikipedia.org/wiki/Battle_of_Adwa) | Conflict | 2 |
| 1899 | [The Second Boer War breaks out in southern Africa](https://en.wikipedia.org/wiki/Second_Boer_War) | Conflict | 2 |
| 1901 | [Australia's colonies unite as one nation](https://en.wikipedia.org/wiki/Federation_of_Australia) | Politics | 2 |
| 1912 | [Captain Scott reaches the South Pole, weeks after Amundsen](https://en.wikipedia.org/wiki/Terra_Nova_expedition) | Exploration | 2 |
| 1912 | [Puyi, the last Emperor of China, abdicates](https://en.wikipedia.org/wiki/Puyi) | Politics | 2 |
| 1913 | [Suffragette Emily Davison runs onto the course at the Derby](https://en.wikipedia.org/wiki/Emily_Davison) | Politics | 2 |
| 1914 | [Shackleton's Endurance sails for Antarctica](https://en.wikipedia.org/wiki/Imperial_Trans-Antarctic_Expedition) | Exploration | 2 |
| 1916 | [The Battle of the Somme begins](https://en.wikipedia.org/wiki/Battle_of_the_Somme) | Conflict | 1 |
| 1916 | [Irish rebels launch the Easter Rising in Dublin](https://en.wikipedia.org/wiki/Easter_Rising) | Politics | 2 |
| 1917 | [Lenin's Bolsheviks seize power in Russia](https://en.wikipedia.org/wiki/October_Revolution) | Politics | 1 |
| 1918 | [Some British women win the right to vote](https://en.wikipedia.org/wiki/Representation_of_the_People_Act_1918) | Politics | 2 |
| 1919 | [The Treaty of Versailles is signed](https://en.wikipedia.org/wiki/Treaty_of_Versailles) | Politics | 1 |
| 1920 | [The Nineteenth Amendment gives American women the vote](https://en.wikipedia.org/wiki/Nineteenth_Amendment_to_the_United_States_Constitution) | Politics | 2 |
| 1922 | [Mussolini's March on Rome brings him to power](https://en.wikipedia.org/wiki/March_on_Rome) | Politics | 2 |
| 1923 | [Mustafa Kemal Ataturk proclaims the Republic of Turkey](https://en.wikipedia.org/wiki/Mustafa_Kemal_Atat%C3%BCrk) | Politics | 2 |
| 1927 | [Charles Lindbergh flies solo across the Atlantic](https://en.wikipedia.org/wiki/Charles_Lindbergh) | Exploration | 1 |
| 1929 | [The Wall Street Crash hits the New York stock market](https://en.wikipedia.org/wiki/Wall_Street_crash_of_1929) | Politics | 1 |
| 1930 | [Gandhi leads the Salt March to the sea](https://en.wikipedia.org/wiki/Salt_March) | Politics | 1 |
| 1933 | [Adolf Hitler becomes Chancellor of Germany](https://en.wikipedia.org/wiki/Adolf_Hitler) | Politics | 1 |
| 1934 | [Mao's Communists begin the Long March](https://en.wikipedia.org/wiki/Long_March) | Conflict | 2 |
| 1936 | [The Spanish Civil War begins](https://en.wikipedia.org/wiki/Spanish_Civil_War) | Conflict | 2 |
| 1936 | [King Edward VIII gives up the throne](https://en.wikipedia.org/wiki/Edward_VIII_abdication_crisis) | Politics | 1 |
| 1937 | [Amelia Earhart disappears over the Pacific](https://en.wikipedia.org/wiki/Amelia_Earhart) | Exploration | 1 |
| 1939 | [Germany invades Poland, starting the Second World War](https://en.wikipedia.org/wiki/Invasion_of_Poland) | Conflict | 1 |
| 1940 | [Allied soldiers are evacuated from the beaches of Dunkirk](https://en.wikipedia.org/wiki/Dunkirk_evacuation) | Conflict | 1 |
| 1940 | [The Battle of Britain is fought in the skies over England](https://en.wikipedia.org/wiki/Battle_of_Britain) | Conflict | 1 |
| 1941 | [Japan attacks the US fleet at Pearl Harbor](https://en.wikipedia.org/wiki/Attack_on_Pearl_Harbor) | Conflict | 1 |
| 1942 | [The US Navy wins the Battle of Midway](https://en.wikipedia.org/wiki/Battle_of_Midway) | Conflict | 2 |
| 1945 | [VE Day: the war in Europe ends](https://en.wikipedia.org/wiki/Victory_in_Europe_Day) | Conflict | 1 |
| 1945 | [An atomic bomb is dropped on Hiroshima](https://en.wikipedia.org/wiki/Atomic_bombings_of_Hiroshima_and_Nagasaki) | Conflict | 1 |
| 1947 | [Thor Heyerdahl sails the raft Kon-Tiki across the Pacific](https://en.wikipedia.org/wiki/Kon-Tiki_expedition) | Exploration | 2 |
| 1948 | [Mahatma Gandhi is assassinated in New Delhi](https://en.wikipedia.org/wiki/Assassination_of_Mahatma_Gandhi) | Politics | 1 |
| 1948 | [The State of Israel is declared](https://en.wikipedia.org/wiki/Israeli_Declaration_of_Independence) | Politics | 2 |
| 1948 | [The Berlin Airlift begins](https://en.wikipedia.org/wiki/Berlin_Blockade) | Politics | 2 |
| 1949 | [NATO is founded](https://en.wikipedia.org/wiki/NATO) | Politics | 2 |
| 1949 | [Mao Zedong proclaims the People's Republic of China](https://en.wikipedia.org/wiki/Proclamation_of_the_People%27s_Republic_of_China) | Politics | 1 |
| 1950 | [The Korean War begins](https://en.wikipedia.org/wiki/Korean_War) | Conflict | 2 |
| 1953 | [Elizabeth II is crowned at Westminster Abbey](https://en.wikipedia.org/wiki/Coronation_of_Elizabeth_II) | Politics | 1 |
| 1955 | [Rosa Parks refuses to give up her bus seat](https://en.wikipedia.org/wiki/Rosa_Parks) | Politics | 1 |
| 1956 | [The Suez Crisis breaks out over Egypt's canal](https://en.wikipedia.org/wiki/Suez_Crisis) | Politics | 2 |
| 1957 | [Laika the dog becomes the first animal to orbit the Earth](https://en.wikipedia.org/wiki/Laika) | Space | 1 |
| 1957 | [Six countries sign the Treaty of Rome](https://en.wikipedia.org/wiki/Treaty_of_Rome) | Politics | 2 |
| 1958 | [The submarine Nautilus passes under the North Pole](https://en.wikipedia.org/wiki/USS_Nautilus_(SSN-571)) | Exploration | 3 |
| 1959 | [Luna 3 takes the first photographs of the far side of the Moon](https://en.wikipedia.org/wiki/Luna_3) | Space | 3 |
| 1959 | [Fidel Castro takes power in Cuba](https://en.wikipedia.org/wiki/Fidel_Castro) | Politics | 2 |
| 1960 | [Two men in the bathyscaphe Trieste reach the ocean's deepest point](https://en.wikipedia.org/wiki/Bathyscaphe_Trieste) | Exploration | 2 |
| 1960 | [Nigeria becomes independent from Britain](https://en.wikipedia.org/wiki/Independence_Day_(Nigeria)) | Politics | 2 |
| 1961 | [The Berlin Wall is built overnight](https://en.wikipedia.org/wiki/Berlin_Wall) | Politics | 1 |
| 1962 | [The Cuban Missile Crisis brings the world close to nuclear war](https://en.wikipedia.org/wiki/Cuban_Missile_Crisis) | Politics | 1 |
| 1963 | [Martin Luther King Jr. gives his I Have a Dream speech](https://en.wikipedia.org/wiki/I_Have_a_Dream) | Politics | 1 |
| 1963 | [President John F. Kennedy is assassinated in Dallas](https://en.wikipedia.org/wiki/Assassination_of_John_F._Kennedy) | Politics | 1 |
| 1965 | [Singapore becomes an independent country](https://en.wikipedia.org/wiki/Proclamation_of_Singapore) | Politics | 2 |
| 1966 | [Luna 9 makes the first soft landing on the Moon](https://en.wikipedia.org/wiki/Luna_9) | Space | 3 |
| 1966 | [Mao launches the Cultural Revolution in China](https://en.wikipedia.org/wiki/Cultural_Revolution) | Politics | 2 |
| 1968 | [Martin Luther King Jr. is assassinated in Memphis](https://en.wikipedia.org/wiki/Assassination_of_Martin_Luther_King_Jr.) | Politics | 1 |
| 1971 | [Bangladesh wins its independence](https://en.wikipedia.org/wiki/Bangladesh_Liberation_War) | Politics | 2 |
| 1973 | [The United States launches its space station, Skylab](https://en.wikipedia.org/wiki/Skylab) | Space | 2 |
| 1973 | [The Paris Peace Accords end US fighting in Vietnam](https://en.wikipedia.org/wiki/Paris_Peace_Accords) | Politics | 2 |
| 1974 | [Richard Nixon resigns as President after the Watergate scandal](https://en.wikipedia.org/wiki/Richard_Nixon) | Politics | 1 |
| 1975 | [Junko Tabei becomes the first woman to climb Everest](https://en.wikipedia.org/wiki/Junko_Tabei) | Exploration | 2 |
| 1975 | [Saigon falls and the Vietnam War ends](https://en.wikipedia.org/wiki/Fall_of_Saigon) | Conflict | 2 |
| 1978 | [Messner and Habeler climb Everest without bottled oxygen](https://en.wikipedia.org/wiki/Reinhold_Messner) | Exploration | 3 |
| 1979 | [Margaret Thatcher becomes Britain's first woman prime minister](https://en.wikipedia.org/wiki/Margaret_Thatcher) | Politics | 1 |
| 1979 | [Ayatollah Khomeini returns to Iran from exile](https://en.wikipedia.org/wiki/Ruhollah_Khomeini) | Politics | 2 |
| 1980 | [The Solidarity trade union is founded in Poland](https://en.wikipedia.org/wiki/Solidarity_(Polish_trade_union)) | Politics | 2 |
| 1981 | [Prince Charles marries Lady Diana Spencer](https://en.wikipedia.org/wiki/Wedding_of_Prince_Charles_and_Lady_Diana_Spencer) | Politics | 1 |
| 1982 | [The Falklands War is fought between Argentina and Britain](https://en.wikipedia.org/wiki/Falklands_War) | Conflict | 2 |
| 1984 | [Bruce McCandless makes the first untethered spacewalk](https://en.wikipedia.org/wiki/Bruce_McCandless_II) | Space | 3 |
| 1985 | [Robert Ballard's team finds the wreck of the Titanic](https://en.wikipedia.org/wiki/Wreck_of_the_Titanic) | Exploration | 1 |
| 1986 | [The Soviet Union launches the Mir space station](https://en.wikipedia.org/wiki/Mir) | Space | 2 |
| 1990 | [East and West Germany reunite](https://en.wikipedia.org/wiki/German_reunification) | Politics | 1 |
| 1991 | [The Soviet Union breaks up](https://en.wikipedia.org/wiki/Dissolution_of_the_Soviet_Union) | Politics | 1 |
| 1992 | [The Maastricht Treaty creates the European Union](https://en.wikipedia.org/wiki/Maastricht_Treaty) | Politics | 2 |
| 1994 | [Nelson Mandela becomes President of South Africa](https://en.wikipedia.org/wiki/Nelson_Mandela) | Politics | 1 |
| 1997 | [Mars Pathfinder lands and its rover Sojourner explores Mars](https://en.wikipedia.org/wiki/Mars_Pathfinder) | Space | 2 |
| 1997 | [Britain hands Hong Kong back to China](https://en.wikipedia.org/wiki/Handover_of_Hong_Kong) | Politics | 1 |
| 1997 | [Diana, Princess of Wales, dies in a car crash in Paris](https://en.wikipedia.org/wiki/Death_of_Diana,_Princess_of_Wales) | Politics | 1 |
| 1998 | [The Good Friday Agreement is signed in Northern Ireland](https://en.wikipedia.org/wiki/Good_Friday_Agreement) | Politics | 2 |
| 1999 | [The first nonstop balloon flight around the world is completed](https://en.wikipedia.org/wiki/Breitling_Orbiter) | Exploration | 2 |
| 2001 | [Dennis Tito becomes the first space tourist](https://en.wikipedia.org/wiki/Dennis_Tito) | Space | 2 |
| 2001 | [Terrorist attacks destroy the World Trade Center in New York](https://en.wikipedia.org/wiki/September_11_attacks) | Conflict | 1 |
| 2003 | [The Space Shuttle Columbia breaks up on its return to Earth](https://en.wikipedia.org/wiki/Space_Shuttle_Columbia_disaster) | Space | 1 |
| 2004 | [SpaceShipOne makes the first private flight into space](https://en.wikipedia.org/wiki/SpaceShipOne) | Space | 2 |
| 2004 | [An earthquake causes a huge tsunami in the Indian Ocean](https://en.wikipedia.org/wiki/2004_Indian_Ocean_earthquake_and_tsunami) | Nature | 1 |
| 2005 | [Hurricane Katrina floods New Orleans](https://en.wikipedia.org/wiki/Hurricane_Katrina) | Nature | 1 |
| 2008 | [Barack Obama is elected President of the United States](https://en.wikipedia.org/wiki/Barack_Obama) | Politics | 1 |
| 2008 | [The bank Lehman Brothers collapses](https://en.wikipedia.org/wiki/Bankruptcy_of_Lehman_Brothers) | Politics | 2 |
| 2010 | [Thirty-three trapped miners are rescued in Chile](https://en.wikipedia.org/wiki/2010_Copiap%C3%B3_mining_accident) | Exploration | 2 |
| 2011 | [The Space Shuttle makes its last flight](https://en.wikipedia.org/wiki/STS-135) | Space | 2 |
| 2011 | [A tsunami causes a nuclear accident at Fukushima in Japan](https://en.wikipedia.org/wiki/Fukushima_nuclear_accident) | Disasters | 1 |
| 2011 | [Prince William marries Catherine Middleton](https://en.wikipedia.org/wiki/Wedding_of_Prince_William_and_Catherine_Middleton) | Politics | 2 |
| 2012 | [Film director James Cameron makes a solo dive to the Mariana Trench](https://en.wikipedia.org/wiki/Deepsea_Challenger) | Exploration | 2 |
| 2012 | [Felix Baumgartner skydives from the edge of space](https://en.wikipedia.org/wiki/Red_Bull_Stratos) | Exploration | 1 |
| 2013 | [China lands the Chang'e 3 probe and its Yutu rover on the Moon](https://en.wikipedia.org/wiki/Chang%27e_3) | Space | 3 |
| 2013 | [Pope Francis is elected](https://en.wikipedia.org/wiki/Pope_Francis) | Culture | 2 |
| 2015 | [SpaceX lands an orbital rocket booster back on Earth](https://en.wikipedia.org/wiki/Falcon_9_flight_20) | Space | 2 |
| 2015 | [Nearly every country agrees to fight climate change in Paris](https://en.wikipedia.org/wiki/Paris_Agreement) | Politics | 2 |
