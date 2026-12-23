# Bygone batch 3: spot-check (BY-04)

For owner task O-02 in [bygone-backlog.md](bygone-backlog.md). Batch 3 is **201 science, inventions and space events** (1572 to 2015) in [content/bygone/batch-3.json](../content/bygone/batch-3.json); 42 of them (21%) are well-known (fame 1).

**How they were checked:** each event was drafted by Claude; `node tools/bygone-bank-check.mjs --sources` read its Wikipedia article and confirmed the year appears in it (200 of 201 first time; the cosmic microwave background was dropped because sources split between 1964 and 1965, and replaced with Comet Shoemaker-Levy 9 hitting Jupiter in 1994). Claude then re-read every event and fixed: Linnaeus's detail (his two-part names came later), Sholes's typewriter detail (QWERTY came after the patent), the Taung Child (the first *Australopithecus*, not the first early human found in Africa), Miller-Urey (run in 1952, reported in 1953: the title now says "reports"), Amazon's garage (near Seattle), YouTube's first clip (length dropped, sources differ), and swapped the Dead Sea Scrolls (found 1946 or 1947) for the Sutton Hoo ship burial (1939). All are stored to the year.

The 20 below are the ones where the year is easiest to get wrong (a patent versus a first use, a find versus a publication).

## The 20 to check

For each: is the **date** right, is the **event** described fairly, and does the **title** avoid giving the date away? Reply with the numbers of any that are wrong (and what to change), or "all fine".

| # | Year | Event (title) | Shown after the set (detail) | Source |
|---|---|---|---|---|
| 1 | 1582 | Pope Gregory XIII introduces a new calendar | Ten days were skipped to bring the calendar back in line with the seasons. | [Gregorian calendar](https://en.wikipedia.org/wiki/Gregorian_calendar) |
| 2 | 1637 | Descartes publishes I think, therefore I am | The phrase comes from his Discourse on the Method. | [Discourse on the Method](https://en.wikipedia.org/wiki/Discourse_on_the_Method) |
| 3 | 1761 | John Harrison's sea clock passes its voyage to Jamaica | His clock let sailors work out their longitude at sea. | [John Harrison](https://en.wikipedia.org/wiki/John_Harrison) |
| 4 | 1758 | Halley's Comet returns, just as Halley predicted | He had died sixteen years before it came back. | [Halley's Comet](https://en.wikipedia.org/wiki/Halley%27s_Comet) |
| 5 | 1804 | Richard Trevithick's steam locomotive pulls the first train on rails | It hauled iron and passengers at an ironworks in Wales. | [Richard Trevithick](https://en.wikipedia.org/wiki/Richard_Trevithick) |
| 6 | 1811 | Mary Anning and her brother find an ichthyosaur fossil | She became one of the great fossil hunters of her time. | [Mary Anning](https://en.wikipedia.org/wiki/Mary_Anning) |
| 7 | 1846 | Ether is first used in public to put a patient to sleep for surgery | The demonstration took place in Boston. | [William T. G. Morton](https://en.wikipedia.org/wiki/William_T._G._Morton) |
| 8 | 1856 | Quarry workers find Neanderthal bones in Germany | They were the first fossils recognised as an extinct kind of human. | [Neanderthal 1](https://en.wikipedia.org/wiki/Neanderthal_1) |
| 9 | 1859 | Edwin Drake strikes oil in Pennsylvania | It was the first well drilled for oil in the United States. | [Drake Well](https://en.wikipedia.org/wiki/Drake_Well) |
| 10 | 1886 | Karl Benz patents his motor car | The three-wheeled Motorwagen is seen as the first modern car. | [Benz Patent-Motorwagen](https://en.wikipedia.org/wiki/Benz_Patent-Motorwagen) |
| 11 | 1928 | C. V. Raman discovers how light changes colour when it scatters | He won India's first Nobel Prize in science for it. | [C. V. Raman](https://en.wikipedia.org/wiki/C._V._Raman) |
| 12 | 1930 | Frank Whittle patents the jet engine | The first British jet plane flew eleven years later. | [Frank Whittle](https://en.wikipedia.org/wiki/Frank_Whittle) |
| 13 | 1938 | A coelacanth, a fish thought long extinct, is caught off South Africa | Scientists had known it only from fossils. | [Coelacanth](https://en.wikipedia.org/wiki/Coelacanth) |
| 14 | 1939 | Archaeologists uncover the Anglo-Saxon ship burial at Sutton Hoo | The grave held a king's helmet, sword and gold treasures. | [Sutton Hoo](https://en.wikipedia.org/wiki/Sutton_Hoo) |
| 15 | 1954 | The first nuclear power station joins an electricity grid | It opened at Obninsk, near Moscow. | [Obninsk Nuclear Power Plant](https://en.wikipedia.org/wiki/Obninsk_Nuclear_Power_Plant) |
| 16 | 1967 | The first cash machine opens at a bank in London | It paid out using special cheques instead of cards. | [Automated teller machine](https://en.wikipedia.org/wiki/Automated_teller_machine) |
| 17 | 1976 | Viking 1 makes the first successful landing on Mars | It sent back the first pictures from the Martian surface. | [Viking 1](https://en.wikipedia.org/wiki/Viking_1) |
| 18 | 1978 | Graeme Clark's team fits the first multi-channel bionic ear | The implant lets many deaf people hear. | [Graeme Clark (doctor)](https://en.wikipedia.org/wiki/Graeme_Clark_(doctor)) |
| 19 | 1983 | Nintendo launches its Family Computer games console in Japan | Abroad it was sold as the Nintendo Entertainment System. | [Nintendo Entertainment System](https://en.wikipedia.org/wiki/Nintendo_Entertainment_System) |
| 20 | 2014 | India's Mangalyaan probe goes into orbit around Mars | India was the first country to reach Mars orbit on its first try. | [Mars Orbiter Mission](https://en.wikipedia.org/wiki/Mars_Orbiter_Mission) |

## All 201 events, by date

| Year | Event | Category | Fame |
|---|---|---|---|
| 1572 | [Tycho Brahe sees a brilliant new star in Cassiopeia](https://en.wikipedia.org/wiki/SN_1572) | Space | 3 |
| 1582 | [Pope Gregory XIII introduces a new calendar](https://en.wikipedia.org/wiki/Gregorian_calendar) | Science | 2 |
| 1608 | [Hans Lipperhey applies for a patent on the telescope](https://en.wikipedia.org/wiki/Hans_Lipperhey) | Inventions | 2 |
| 1609 | [Kepler shows that planets move in ellipses](https://en.wikipedia.org/wiki/Astronomia_nova) | Space | 3 |
| 1628 | [William Harvey shows that the heart pumps blood around the body](https://en.wikipedia.org/wiki/William_Harvey) | Science | 2 |
| 1633 | [Galileo is put on trial for saying the Earth goes round the Sun](https://en.wikipedia.org/wiki/Galileo_affair) | Science | 1 |
| 1637 | [Descartes publishes I think, therefore I am](https://en.wikipedia.org/wiki/Discourse_on_the_Method) | Culture | 2 |
| 1642 | [Blaise Pascal builds a mechanical calculator](https://en.wikipedia.org/wiki/Pascal%27s_calculator) | Inventions | 3 |
| 1643 | [Evangelista Torricelli invents the mercury barometer](https://en.wikipedia.org/wiki/Evangelista_Torricelli) | Inventions | 3 |
| 1656 | [Christiaan Huygens builds the first pendulum clock](https://en.wikipedia.org/wiki/Pendulum_clock) | Inventions | 3 |
| 1660 | [The Royal Society is founded in London](https://en.wikipedia.org/wiki/Royal_Society) | Science | 3 |
| 1662 | [Robert Boyle publishes his law about the pressure of gases](https://en.wikipedia.org/wiki/Boyle%27s_law) | Science | 3 |
| 1665 | [Robert Hooke's Micrographia names the cell](https://en.wikipedia.org/wiki/Micrographia) | Science | 2 |
| 1675 | [The Royal Observatory is founded at Greenwich](https://en.wikipedia.org/wiki/Royal_Observatory,_Greenwich) | Science | 2 |
| 1676 | [Antonie van Leeuwenhoek sees bacteria through his microscope](https://en.wikipedia.org/wiki/Antonie_van_Leeuwenhoek) | Science | 2 |
| 1698 | [Thomas Savery patents a steam pump for draining mines](https://en.wikipedia.org/wiki/Thomas_Savery) | Inventions | 3 |
| 1705 | [Edmond Halley predicts that a comet will return](https://en.wikipedia.org/wiki/Edmond_Halley) | Space | 2 |
| 1709 | [Abraham Darby smelts iron using coke instead of charcoal](https://en.wikipedia.org/wiki/Abraham_Darby_I) | Inventions | 3 |
| 1712 | [Thomas Newcomen builds his steam engine](https://en.wikipedia.org/wiki/Newcomen_atmospheric_engine) | Inventions | 2 |
| 1714 | [Daniel Fahrenheit makes the first mercury thermometer](https://en.wikipedia.org/wiki/Daniel_Gabriel_Fahrenheit) | Inventions | 3 |
| 1733 | [John Kay invents the flying shuttle for weaving](https://en.wikipedia.org/wiki/Flying_shuttle) | Inventions | 3 |
| 1735 | [Carl Linnaeus publishes his system for naming living things](https://en.wikipedia.org/wiki/Systema_Naturae) | Science | 3 |
| 1742 | [Anders Celsius proposes his temperature scale](https://en.wikipedia.org/wiki/Anders_Celsius) | Science | 2 |
| 1752 | [Benjamin Franklin flies a kite in a thunderstorm](https://en.wikipedia.org/wiki/Kite_experiment) | Science | 1 |
| 1758 | [Halley's Comet returns, just as Halley predicted](https://en.wikipedia.org/wiki/Halley%27s_Comet) | Space | 2 |
| 1761 | [John Harrison's sea clock passes its voyage to Jamaica](https://en.wikipedia.org/wiki/John_Harrison) | Inventions | 3 |
| 1766 | [Henry Cavendish discovers hydrogen](https://en.wikipedia.org/wiki/Henry_Cavendish) | Science | 3 |
| 1769 | [Richard Arkwright patents the water frame for spinning cotton](https://en.wikipedia.org/wiki/Water_frame) | Inventions | 3 |
| 1774 | [Joseph Priestley discovers oxygen](https://en.wikipedia.org/wiki/Joseph_Priestley) | Science | 2 |
| 1781 | [William Herschel discovers the planet Uranus](https://en.wikipedia.org/wiki/Uranus) | Space | 2 |
| 1794 | [Eli Whitney patents the cotton gin](https://en.wikipedia.org/wiki/Cotton_gin) | Inventions | 2 |
| 1800 | [Alessandro Volta invents the electric battery](https://en.wikipedia.org/wiki/Voltaic_pile) | Inventions | 1 |
| 1801 | [Giuseppe Piazzi discovers Ceres, the largest asteroid](https://en.wikipedia.org/wiki/Ceres_(dwarf_planet)) | Space | 3 |
| 1803 | [John Dalton puts forward his theory of atoms](https://en.wikipedia.org/wiki/John_Dalton) | Science | 3 |
| 1804 | [Richard Trevithick's steam locomotive pulls the first train on rails](https://en.wikipedia.org/wiki/Richard_Trevithick) | Inventions | 2 |
| 1807 | [Robert Fulton's steamboat begins service on the Hudson River](https://en.wikipedia.org/wiki/North_River_Steamboat) | Inventions | 2 |
| 1811 | [Mary Anning and her brother find an ichthyosaur fossil](https://en.wikipedia.org/wiki/Mary_Anning) | Science | 2 |
| 1816 | [Rene Laennec invents the stethoscope](https://en.wikipedia.org/wiki/Ren%C3%A9_Laennec) | Inventions | 2 |
| 1817 | [Karl Drais rides his running machine, an early bicycle](https://en.wikipedia.org/wiki/Dandy_horse) | Inventions | 2 |
| 1820 | [Hans Christian Orsted finds that electricity moves a compass needle](https://en.wikipedia.org/wiki/Hans_Christian_%C3%98rsted) | Science | 3 |
| 1824 | [William Buckland names Megalosaurus, the first dinosaur described](https://en.wikipedia.org/wiki/Megalosaurus) | Science | 2 |
| 1825 | [The Stockton and Darlington Railway opens](https://en.wikipedia.org/wiki/Stockton_and_Darlington_Railway) | Inventions | 2 |
| 1830 | [The Liverpool and Manchester Railway opens](https://en.wikipedia.org/wiki/Liverpool_and_Manchester_Railway) | Inventions | 3 |
| 1831 | [Michael Faraday discovers how to make electricity with a magnet](https://en.wikipedia.org/wiki/Michael_Faraday) | Science | 2 |
| 1831 | [HMS Beagle sets sail with the young Charles Darwin aboard](https://en.wikipedia.org/wiki/Second_voyage_of_HMS_Beagle) | Science | 2 |
| 1839 | [Louis Daguerre's way of taking photographs is announced](https://en.wikipedia.org/wiki/Daguerreotype) | Inventions | 2 |
| 1840 | [The Penny Black, the first postage stamp, goes on sale](https://en.wikipedia.org/wiki/Penny_Black) | Inventions | 1 |
| 1842 | [Richard Owen coins the word dinosaur](https://en.wikipedia.org/wiki/Dinosaur) | Science | 2 |
| 1843 | [Ada Lovelace publishes what is often called the first computer program](https://en.wikipedia.org/wiki/Ada_Lovelace) | Inventions | 2 |
| 1846 | [The planet Neptune is discovered](https://en.wikipedia.org/wiki/Neptune) | Space | 2 |
| 1846 | [Ether is first used in public to put a patient to sleep for surgery](https://en.wikipedia.org/wiki/William_T._G._Morton) | Science | 2 |
| 1846 | [Elias Howe patents his sewing machine](https://en.wikipedia.org/wiki/Elias_Howe) | Inventions | 3 |
| 1847 | [Ignaz Semmelweis tells doctors to wash their hands](https://en.wikipedia.org/wiki/Ignaz_Semmelweis) | Science | 2 |
| 1854 | [John Snow traces a cholera outbreak to a London water pump](https://en.wikipedia.org/wiki/1854_Broad_Street_cholera_outbreak) | Science | 2 |
| 1856 | [Henry Bessemer patents a cheap way of making steel](https://en.wikipedia.org/wiki/Bessemer_process) | Inventions | 3 |
| 1856 | [Quarry workers find Neanderthal bones in Germany](https://en.wikipedia.org/wiki/Neanderthal_1) | Science | 3 |
| 1858 | [The first telegraph cable across the Atlantic carries a message](https://en.wikipedia.org/wiki/Transatlantic_telegraph_cable) | Inventions | 2 |
| 1859 | [Edwin Drake strikes oil in Pennsylvania](https://en.wikipedia.org/wiki/Drake_Well) | Inventions | 3 |
| 1861 | [The first Archaeopteryx skeleton is found in Germany](https://en.wikipedia.org/wiki/Archaeopteryx) | Science | 3 |
| 1863 | [The world's first underground railway opens in London](https://en.wikipedia.org/wiki/London_Underground) | Inventions | 1 |
| 1865 | [Gregor Mendel presents his experiments with pea plants](https://en.wikipedia.org/wiki/Gregor_Mendel) | Science | 2 |
| 1865 | [Joseph Lister first uses antiseptic in surgery](https://en.wikipedia.org/wiki/Joseph_Lister) | Science | 3 |
| 1867 | [Alfred Nobel patents dynamite](https://en.wikipedia.org/wiki/Dynamite) | Inventions | 2 |
| 1868 | [Christopher Sholes patents a practical typewriter](https://en.wikipedia.org/wiki/Christopher_Latham_Sholes) | Inventions | 3 |
| 1869 | [Dmitri Mendeleev publishes his periodic table of the elements](https://en.wikipedia.org/wiki/Dmitri_Mendeleev) | Science | 1 |
| 1869 | [The first railroad across the United States is completed](https://en.wikipedia.org/wiki/First_transcontinental_railroad) | Inventions | 2 |
| 1879 | [Thomas Edison demonstrates his long-lasting light bulb](https://en.wikipedia.org/wiki/Incandescent_light_bulb) | Inventions | 1 |
| 1882 | [Robert Koch identifies the germ that causes tuberculosis](https://en.wikipedia.org/wiki/Robert_Koch) | Science | 3 |
| 1885 | [Louis Pasteur saves a boy bitten by a rabid dog with a new vaccine](https://en.wikipedia.org/wiki/Louis_Pasteur) | Science | 2 |
| 1886 | [Karl Benz patents his motor car](https://en.wikipedia.org/wiki/Benz_Patent-Motorwagen) | Inventions | 1 |
| 1886 | [A pharmacist in Atlanta invents Coca-Cola](https://en.wikipedia.org/wiki/Coca-Cola) | Inventions | 1 |
| 1887 | [The Michelson-Morley experiment finds no ether](https://en.wikipedia.org/wiki/Michelson%E2%80%93Morley_experiment) | Science | 3 |
| 1888 | [John Boyd Dunlop invents the air-filled tyre](https://en.wikipedia.org/wiki/John_Boyd_Dunlop) | Inventions | 3 |
| 1888 | [George Eastman sells the first Kodak camera](https://en.wikipedia.org/wiki/George_Eastman) | Inventions | 2 |
| 1891 | [Eugene Dubois finds the fossil known as Java Man](https://en.wikipedia.org/wiki/Java_Man) | Science | 3 |
| 1893 | [The first Ferris wheel turns at the Chicago World's Fair](https://en.wikipedia.org/wiki/Ferris_Wheel) | Inventions | 2 |
| 1896 | [Henri Becquerel discovers radioactivity](https://en.wikipedia.org/wiki/Henri_Becquerel) | Science | 3 |
| 1897 | [J. J. Thomson discovers the electron](https://en.wikipedia.org/wiki/J._J._Thomson) | Science | 2 |
| 1897 | [Felix Hoffmann makes aspirin in a pure, stable form](https://en.wikipedia.org/wiki/Aspirin) | Science | 2 |
| 1898 | [Marie and Pierre Curie discover polonium and radium](https://en.wikipedia.org/wiki/Marie_Curie) | Science | 1 |
| 1900 | [Max Planck proposes that energy comes in tiny packets](https://en.wikipedia.org/wiki/Max_Planck) | Science | 3 |
| 1901 | [Karl Landsteiner discovers the human blood groups](https://en.wikipedia.org/wiki/Karl_Landsteiner) | Science | 2 |
| 1901 | [Marconi receives a radio signal sent across the Atlantic](https://en.wikipedia.org/wiki/Guglielmo_Marconi) | Inventions | 1 |
| 1902 | [Willis Carrier designs the first modern air conditioner](https://en.wikipedia.org/wiki/Willis_Carrier) | Inventions | 2 |
| 1907 | [Leo Baekeland invents Bakelite, the first fully synthetic plastic](https://en.wikipedia.org/wiki/Bakelite) | Inventions | 3 |
| 1908 | [Ford launches the Model T car](https://en.wikipedia.org/wiki/Ford_Model_T) | Inventions | 1 |
| 1911 | [Ernest Rutherford discovers the atomic nucleus](https://en.wikipedia.org/wiki/Ernest_Rutherford) | Science | 2 |
| 1912 | [Alfred Wegener proposes that the continents drift](https://en.wikipedia.org/wiki/Alfred_Wegener) | Science | 2 |
| 1913 | [Niels Bohr describes electrons circling the nucleus in fixed orbits](https://en.wikipedia.org/wiki/Bohr_model) | Science | 3 |
| 1913 | [Ford starts its moving assembly line](https://en.wikipedia.org/wiki/Assembly_line) | Inventions | 2 |
| 1913 | [The first crossword puzzle appears in a newspaper](https://en.wikipedia.org/wiki/Crossword) | Culture | 2 |
| 1915 | [Albert Einstein completes his general theory of relativity](https://en.wikipedia.org/wiki/General_relativity) | Science | 2 |
| 1919 | [Eclipse photographs show starlight bending, as Einstein predicted](https://en.wikipedia.org/wiki/Eddington_experiment) | Science | 3 |
| 1920 | [KDKA in Pittsburgh makes the first commercial radio broadcast](https://en.wikipedia.org/wiki/KDKA_(AM)) | Inventions | 3 |
| 1921 | [Frederick Banting and Charles Best discover insulin](https://en.wikipedia.org/wiki/Frederick_Banting) | Science | 2 |
| 1924 | [The Taung Child skull is found in South Africa](https://en.wikipedia.org/wiki/Taung_Child) | Science | 3 |
| 1926 | [Robert Goddard launches the first liquid-fuelled rocket](https://en.wikipedia.org/wiki/Robert_H._Goddard) | Space | 2 |
| 1927 | [Georges Lemaitre proposes that the universe is expanding](https://en.wikipedia.org/wiki/Georges_Lema%C3%AEtre) | Space | 2 |
| 1927 | [The Jazz Singer, the first feature film with talking, opens](https://en.wikipedia.org/wiki/The_Jazz_Singer) | Arts | 2 |
| 1928 | [Mickey Mouse appears in Steamboat Willie](https://en.wikipedia.org/wiki/Steamboat_Willie) | Arts | 1 |
| 1928 | [Sliced bread goes on sale for the first time](https://en.wikipedia.org/wiki/Sliced_bread) | Inventions | 2 |
| 1928 | [C. V. Raman discovers how light changes colour when it scatters](https://en.wikipedia.org/wiki/C._V._Raman) | Science | 3 |
| 1929 | [Edwin Hubble shows that galaxies are moving away from us](https://en.wikipedia.org/wiki/Hubble%27s_law) | Space | 2 |
| 1930 | [Clyde Tombaugh discovers Pluto](https://en.wikipedia.org/wiki/Clyde_Tombaugh) | Space | 2 |
| 1930 | [Frank Whittle patents the jet engine](https://en.wikipedia.org/wiki/Frank_Whittle) | Inventions | 2 |
| 1930 | [Subrahmanyan Chandrasekhar works out how big a dying star can be](https://en.wikipedia.org/wiki/Chandrasekhar_limit) | Space | 3 |
| 1932 | [James Chadwick discovers the neutron](https://en.wikipedia.org/wiki/James_Chadwick) | Science | 3 |
| 1935 | [Charles Richter devises his scale for measuring earthquakes](https://en.wikipedia.org/wiki/Richter_magnitude_scale) | Science | 2 |
| 1935 | [Robert Watson-Watt demonstrates radar](https://en.wikipedia.org/wiki/Robert_Watson-Watt) | Inventions | 2 |
| 1935 | [Wallace Carothers invents nylon](https://en.wikipedia.org/wiki/Nylon) | Inventions | 2 |
| 1936 | [Alan Turing describes a universal computing machine](https://en.wikipedia.org/wiki/Turing_machine) | Science | 2 |
| 1937 | [The Golden Gate Bridge opens in San Francisco](https://en.wikipedia.org/wiki/Golden_Gate_Bridge) | Inventions | 1 |
| 1938 | [Laszlo Biro patents the ballpoint pen](https://en.wikipedia.org/wiki/L%C3%A1szl%C3%B3_B%C3%ADr%C3%B3) | Inventions | 2 |
| 1938 | [Scientists in Berlin split the uranium atom](https://en.wikipedia.org/wiki/Nuclear_fission) | Science | 3 |
| 1938 | [A coelacanth, a fish thought long extinct, is caught off South Africa](https://en.wikipedia.org/wiki/Coelacanth) | Science | 2 |
| 1939 | [Igor Sikorsky flies his first practical helicopter](https://en.wikipedia.org/wiki/Sikorsky_VS-300) | Inventions | 3 |
| 1939 | [Archaeologists uncover the Anglo-Saxon ship burial at Sutton Hoo](https://en.wikipedia.org/wiki/Sutton_Hoo) | Culture | 2 |
| 1940 | [Teenagers discover the painted caves of Lascaux](https://en.wikipedia.org/wiki/Lascaux) | Culture | 2 |
| 1942 | [The first nuclear reactor starts up in Chicago](https://en.wikipedia.org/wiki/Chicago_Pile-1) | Science | 3 |
| 1945 | [The first atomic bomb is tested in the New Mexico desert](https://en.wikipedia.org/wiki/Trinity_(nuclear_test)) | Science | 2 |
| 1945 | [Percy Spencer invents the microwave oven](https://en.wikipedia.org/wiki/Microwave_oven) | Inventions | 2 |
| 1946 | [ENIAC, one of the first electronic computers, is unveiled](https://en.wikipedia.org/wiki/ENIAC) | Inventions | 2 |
| 1947 | [The transistor is invented at Bell Labs](https://en.wikipedia.org/wiki/Transistor) | Inventions | 2 |
| 1947 | [Chuck Yeager flies faster than the speed of sound](https://en.wikipedia.org/wiki/Bell_X-1) | Inventions | 2 |
| 1952 | [The world's first jet airliner service begins](https://en.wikipedia.org/wiki/de_Havilland_Comet) | Inventions | 3 |
| 1953 | [Stanley Miller reports making life's building blocks in a flask](https://en.wikipedia.org/wiki/Miller%E2%80%93Urey_experiment) | Science | 3 |
| 1954 | [The first nuclear power station joins an electricity grid](https://en.wikipedia.org/wiki/Obninsk_Nuclear_Power_Plant) | Science | 3 |
| 1955 | [Jonas Salk's polio vaccine is declared safe and effective](https://en.wikipedia.org/wiki/Jonas_Salk) | Science | 1 |
| 1958 | [LEGO patents its interlocking plastic brick](https://en.wikipedia.org/wiki/Lego) | Inventions | 1 |
| 1958 | [Momofuku Ando invents instant noodles](https://en.wikipedia.org/wiki/Instant_noodle) | Inventions | 2 |
| 1958 | [Jack Kilby builds the first integrated circuit](https://en.wikipedia.org/wiki/Integrated_circuit) | Inventions | 2 |
| 1959 | [The Mini car is launched](https://en.wikipedia.org/wiki/Mini) | Inventions | 2 |
| 1960 | [Theodore Maiman builds the first working laser](https://en.wikipedia.org/wiki/Theodore_Maiman) | Inventions | 2 |
| 1960 | [Jane Goodall sees chimpanzees making and using tools](https://en.wikipedia.org/wiki/Jane_Goodall) | Science | 2 |
| 1960 | [The contraceptive pill is approved in the United States](https://en.wikipedia.org/wiki/Combined_oral_contraceptive_pill) | Science | 2 |
| 1962 | [Rachel Carson's book Silent Spring is published](https://en.wikipedia.org/wiki/Silent_Spring) | Science | 2 |
| 1962 | [Telstar sends the first live television pictures across the Atlantic](https://en.wikipedia.org/wiki/Telstar_1) | Space | 2 |
| 1962 | [John Glenn becomes the first American to orbit the Earth](https://en.wikipedia.org/wiki/John_Glenn) | Space | 2 |
| 1963 | [Valentina Tereshkova becomes the first woman in space](https://en.wikipedia.org/wiki/Valentina_Tereshkova) | Space | 1 |
| 1964 | [Japan's bullet train, the Shinkansen, begins service](https://en.wikipedia.org/wiki/Shinkansen) | Inventions | 1 |
| 1965 | [Alexei Leonov makes the first spacewalk](https://en.wikipedia.org/wiki/Alexei_Leonov) | Space | 2 |
| 1967 | [Christiaan Barnard performs the first human heart transplant](https://en.wikipedia.org/wiki/Christiaan_Barnard) | Science | 1 |
| 1967 | [The first cash machine opens at a bank in London](https://en.wikipedia.org/wiki/Automated_teller_machine) | Inventions | 2 |
| 1967 | [Jocelyn Bell Burnell discovers pulsars](https://en.wikipedia.org/wiki/Jocelyn_Bell_Burnell) | Space | 3 |
| 1968 | [Apollo 8 astronauts photograph the Earth rising over the Moon](https://en.wikipedia.org/wiki/Apollo_8) | Space | 2 |
| 1969 | [Concorde makes its first flight](https://en.wikipedia.org/wiki/Concorde) | Inventions | 1 |
| 1969 | [The first message is sent over ARPANET, the forerunner of the internet](https://en.wikipedia.org/wiki/ARPANET) | Inventions | 2 |
| 1970 | [Apollo 13 suffers an explosion on its way to the Moon](https://en.wikipedia.org/wiki/Apollo_13) | Space | 1 |
| 1971 | [Ray Tomlinson sends the first email between computers](https://en.wikipedia.org/wiki/Ray_Tomlinson) | Inventions | 2 |
| 1971 | [Intel sells the first microprocessor on a single chip](https://en.wikipedia.org/wiki/Intel_4004) | Inventions | 3 |
| 1971 | [The Soviet Union launches Salyut 1, the first space station](https://en.wikipedia.org/wiki/Salyut_1) | Space | 3 |
| 1972 | [The arcade game Pong is released](https://en.wikipedia.org/wiki/Pong) | Inventions | 2 |
| 1972 | [Apollo 17 makes the last crewed landing on the Moon](https://en.wikipedia.org/wiki/Apollo_17) | Space | 2 |
| 1973 | [Martin Cooper makes the first call from a handheld mobile phone](https://en.wikipedia.org/wiki/Martin_Cooper_(inventor)) | Inventions | 1 |
| 1974 | [A packet of chewing gum becomes the first product scanned by barcode](https://en.wikipedia.org/wiki/Universal_Product_Code) | Inventions | 2 |
| 1974 | [Erno Rubik invents his cube puzzle](https://en.wikipedia.org/wiki/Rubik%27s_Cube) | Inventions | 1 |
| 1974 | [The fossil skeleton known as Lucy is found in Ethiopia](https://en.wikipedia.org/wiki/Lucy_(Australopithecus)) | Science | 2 |
| 1974 | [Farmers digging a well discover the Terracotta Army](https://en.wikipedia.org/wiki/Terracotta_Army) | Culture | 1 |
| 1975 | [India launches its first satellite, Aryabhata](https://en.wikipedia.org/wiki/Aryabhata_(satellite)) | Space | 3 |
| 1976 | [Steve Jobs and Steve Wozniak found Apple](https://en.wikipedia.org/wiki/Apple_Inc.) | Inventions | 1 |
| 1976 | [Viking 1 makes the first successful landing on Mars](https://en.wikipedia.org/wiki/Viking_1) | Space | 3 |
| 1977 | [The Voyager probes are launched](https://en.wikipedia.org/wiki/Voyager_1) | Space | 2 |
| 1978 | [Louise Brown, the first baby conceived by IVF, is born](https://en.wikipedia.org/wiki/Louise_Brown) | Science | 2 |
| 1978 | [Graeme Clark's team fits the first multi-channel bionic ear](https://en.wikipedia.org/wiki/Graeme_Clark_(doctor)) | Science | 3 |
| 1979 | [Sony launches the Walkman portable cassette player](https://en.wikipedia.org/wiki/Walkman) | Inventions | 1 |
| 1980 | [The World Health Organization declares smallpox eradicated](https://en.wikipedia.org/wiki/Smallpox) | Science | 1 |
| 1981 | [The first Space Shuttle, Columbia, is launched](https://en.wikipedia.org/wiki/STS-1) | Space | 1 |
| 1981 | [IBM launches its Personal Computer](https://en.wikipedia.org/wiki/IBM_Personal_Computer) | Inventions | 2 |
| 1982 | [Compact discs go on sale in Japan](https://en.wikipedia.org/wiki/Compact_disc) | Inventions | 2 |
| 1983 | [Nintendo launches its Family Computer games console in Japan](https://en.wikipedia.org/wiki/Nintendo_Entertainment_System) | Inventions | 2 |
| 1983 | [Scientists in Paris identify the virus that causes AIDS](https://en.wikipedia.org/wiki/HIV) | Science | 3 |
| 1984 | [Apple launches the Macintosh computer](https://en.wikipedia.org/wiki/Macintosh_128K) | Inventions | 2 |
| 1985 | [British scientists report a hole in the ozone layer over Antarctica](https://en.wikipedia.org/wiki/Ozone_depletion) | Science | 2 |
| 1985 | [Microsoft releases the first version of Windows](https://en.wikipedia.org/wiki/Windows_1.0) | Inventions | 2 |
| 1985 | [Nintendo releases Super Mario Bros.](https://en.wikipedia.org/wiki/Super_Mario_Bros.) | Inventions | 1 |
| 1986 | [The Space Shuttle Challenger breaks apart after launch](https://en.wikipedia.org/wiki/Space_Shuttle_Challenger_disaster) | Space | 1 |
| 1989 | [Tim Berners-Lee proposes the World Wide Web](https://en.wikipedia.org/wiki/Tim_Berners-Lee) | Inventions | 1 |
| 1989 | [Nintendo releases the Game Boy](https://en.wikipedia.org/wiki/Game_Boy) | Inventions | 1 |
| 1991 | [Hikers find Otzi the Iceman in the Alps](https://en.wikipedia.org/wiki/%C3%96tzi) | Science | 2 |
| 1992 | [The first text message is sent](https://en.wikipedia.org/wiki/SMS) | Inventions | 2 |
| 1994 | [Pieces of a comet crash into Jupiter](https://en.wikipedia.org/wiki/Comet_Shoemaker%E2%80%93Levy_9) | Space | 2 |
| 1994 | [Jeff Bezos founds Amazon as an online bookshop](https://en.wikipedia.org/wiki/Amazon_(company)) | Inventions | 2 |
| 1995 | [Astronomers find the first planet orbiting a star like the Sun](https://en.wikipedia.org/wiki/51_Pegasi_b) | Space | 3 |
| 1997 | [IBM's Deep Blue beats world chess champion Garry Kasparov](https://en.wikipedia.org/wiki/Deep_Blue_versus_Garry_Kasparov) | Inventions | 1 |
| 1998 | [Larry Page and Sergey Brin found Google](https://en.wikipedia.org/wiki/Google) | Inventions | 1 |
| 1998 | [The first part of the International Space Station is launched](https://en.wikipedia.org/wiki/International_Space_Station) | Space | 2 |
| 2001 | [Wikipedia is launched](https://en.wikipedia.org/wiki/Wikipedia) | Inventions | 1 |
| 2001 | [Apple unveils the iPod](https://en.wikipedia.org/wiki/IPod) | Inventions | 1 |
| 2003 | [Yang Liwei becomes China's first astronaut](https://en.wikipedia.org/wiki/Yang_Liwei) | Space | 2 |
| 2004 | [Mark Zuckerberg launches Facebook from his university room](https://en.wikipedia.org/wiki/Facebook) | Inventions | 1 |
| 2005 | [YouTube is founded](https://en.wikipedia.org/wiki/YouTube) | Inventions | 1 |
| 2006 | [Astronomers decide that Pluto is a dwarf planet, not a planet](https://en.wikipedia.org/wiki/IAU_definition_of_planet) | Space | 1 |
| 2006 | [Twitter is launched](https://en.wikipedia.org/wiki/Twitter) | Inventions | 1 |
| 2007 | [Steve Jobs unveils the first iPhone](https://en.wikipedia.org/wiki/IPhone_(1st_generation)) | Inventions | 1 |
| 2008 | [Satoshi Nakamoto publishes the Bitcoin paper](https://en.wikipedia.org/wiki/Bitcoin) | Inventions | 2 |
| 2008 | [India's Chandrayaan-1 probe sets off for the Moon](https://en.wikipedia.org/wiki/Chandrayaan-1) | Space | 3 |
| 2010 | [Instagram is launched](https://en.wikipedia.org/wiki/Instagram) | Inventions | 1 |
| 2014 | [India's Mangalyaan probe goes into orbit around Mars](https://en.wikipedia.org/wiki/Mars_Orbiter_Mission) | Space | 2 |
| 2014 | [The Philae probe lands on a comet](https://en.wikipedia.org/wiki/Philae_(spacecraft)) | Space | 2 |
| 2015 | [New Horizons flies past Pluto](https://en.wikipedia.org/wiki/New_Horizons) | Space | 2 |
| 2015 | [Detectors pick up gravitational waves for the first time](https://en.wikipedia.org/wiki/First_observation_of_gravitational_waves) | Space | 2 |
