
import type { FactCard } from '../types';
import type { SeededRng } from './seed';

export type DailyFactPack = {
  themeTitle: string;
  facts: FactCard[];
  setCompletionBonus: number;
};

export type KeyResolutionResult = {
  unlockedFact: FactCard | null;
  coinsAwarded: number;
  overflowKeyConverted: boolean;
  setJustCompleted: boolean;
  updatedUnlockedFactIds: string[];
  updatedSetBonusClaimed: boolean;
};

export const OVERFLOW_KEY_COINS = 25;

type FactBankEntry = {
  id: string;
  topic: string;
  title: string;
  body: string;
  coinReward: number;
};

type FactThemeGroup = {
  themeTitle: string;
  setCompletionBonus: number;
  entries: readonly FactBankEntry[];
};

const FACT_THEMES: readonly FactThemeGroup[] = [
  {
    themeTitle: 'Strange Wonders of the Animal Kingdom',
    setCompletionBonus: 120,
    entries: [
      {
        id: 'animal-1',
        topic: 'Octopuses',
        title: 'Three Hearts, Blue Blood',
        body: 'Octopuses have three hearts, blue blood, and neurons distributed throughout their arms.',
        coinReward: 20,
      },
      {
        id: 'animal-2',
        topic: 'Wombats',
        title: 'The Cube-Shaped Mystery',
        body: 'Wombats produce cube-shaped droppings because different regions of their intestines stretch and contract unevenly.',
        coinReward: 25,
      },
      {
        id: 'animal-3',
        topic: 'Flamingos',
        title: 'Pink Is What They Eat',
        body: 'Flamingos get their pink and reddish colors from carotenoid pigments in the algae and tiny animals they eat.',
        coinReward: 20,
      },
      {
        id: 'animal-4',
        topic: 'Sea Otters',
        title: 'The Floating Hand-Hold',
        body: 'Sea otters sometimes hold hands while resting in groups so they are less likely to drift apart.',
        coinReward: 25,
      },
      {
        id: 'animal-5',
        topic: 'Crows',
        title: 'Faces They Never Forget',
        body: 'Crows can recognize individual human faces and remember people they associate with danger.',
        coinReward: 30,
      },
      {
        id: 'animal-6',
        topic: 'Mantis Shrimp',
        title: 'Eyes from Another World',
        body: 'Mantis shrimp have extraordinarily complex eyes with multiple types of photoreceptors, including sensitivity to ultraviolet light.',
        coinReward: 30,
      },
    ],
  },
  {
    themeTitle: 'Space Is Stranger Than Fiction',
    setCompletionBonus: 120,
    entries: [
      {
        id: 'space-1',
        topic: 'Venus',
        title: 'A Day Longer Than a Year',
        body: 'Venus takes longer to rotate once on its axis than it takes to complete one orbit around the Sun.',
        coinReward: 20,
      },
      {
        id: 'space-2',
        topic: 'Saturn',
        title: 'A Planet That Could Float',
        body: 'Saturn has an average density lower than water, although no ocean could realistically hold a planet-sized object.',
        coinReward: 25,
      },
      {
        id: 'space-3',
        topic: 'Neutron Stars',
        title: 'A Cosmic Teaspoon',
        body: 'A teaspoon of neutron-star material would have a mass of billions of tonnes under Earth gravity.',
        coinReward: 30,
      },
      {
        id: 'space-4',
        topic: 'Mars',
        title: 'Sunsets Turn Blue',
        body: 'Dust in the Martian atmosphere scatters sunlight in a way that can make sunsets appear bluish near the Sun.',
        coinReward: 20,
      },
      {
        id: 'space-5',
        topic: 'The Moon',
        title: 'The Moon Is Slowly Escaping',
        body: 'The Moon moves away from Earth by approximately 3.8 centimetres every year because of tidal interactions.',
        coinReward: 25,
      },
      {
        id: 'space-6',
        topic: 'Space Exploration',
        title: 'Footprints That Outlive Empires',
        body: 'Without wind or rain to erase them, footprints left on the Moon can potentially remain for millions of years.',
        coinReward: 30,
      },
    ],
  },
  {
    themeTitle: 'Human Body: Weird but Wonderful',
    setCompletionBonus: 120,
    entries: [
      {
        id: 'body-1',
        topic: 'Bones',
        title: 'Babies Have More Bones',
        body: 'Babies are born with around 270 bones, many of which gradually fuse as they grow into adults with 206.',
        coinReward: 20,
      },
      {
        id: 'body-2',
        topic: 'Brain',
        title: 'Your Brain Runs on Electricity',
        body: 'Your brain contains billions of neurons that communicate using electrical signals and chemical messengers.',
        coinReward: 25,
      },
      {
        id: 'body-3',
        topic: 'Stomach',
        title: 'A Self-Protecting Stomach',
        body: 'Your stomach protects itself from its own digestive acid using a constantly maintained mucus-bicarbonate barrier.',
        coinReward: 25,
      },
      {
        id: 'body-4',
        topic: 'Skin',
        title: 'Your Skin Is Always Replacing Itself',
        body: 'Your outer skin layer continually sheds dead cells and replaces them with newly produced cells.',
        coinReward: 20,
      },
      {
        id: 'body-5',
        topic: 'Blood',
        title: 'A Highway of Tiny Cells',
        body: 'A typical adult has roughly 20 to 30 trillion red blood cells circulating through the body.',
        coinReward: 30,
      },
      {
        id: 'body-6',
        topic: 'Eyes',
        title: 'Your Eyes Have a Blind Spot',
        body: 'Each eye has a natural blind spot where the optic nerve exits the retina, but your brain fills in much of the missing visual information.',
        coinReward: 30,
      },
    ],
  },
  {
    themeTitle: 'Ancient Civilizations and Lost Worlds',
    setCompletionBonus: 120,
    entries: [
      {
        id: 'history-1',
        topic: 'Ancient Egypt',
        title: 'Cleopatra and the Pyramids',
        body: 'Cleopatra lived closer in time to the first Moon landing than to the construction of the Great Pyramid of Giza.',
        coinReward: 30,
      },
      {
        id: 'history-2',
        topic: 'Roman History',
        title: 'Roman Concrete That Survived',
        body: 'Some ancient Roman marine concrete structures have survived for nearly two thousand years, partly because seawater can promote the growth of strengthening minerals.',
        coinReward: 25,
      },
      {
        id: 'history-3',
        topic: 'Ancient Greece',
        title: 'The Original Computer',
        body: 'The Antikythera mechanism was an ancient Greek device with intricate gears used to calculate astronomical cycles.',
        coinReward: 30,
      },
      {
        id: 'history-4',
        topic: 'Indus Valley',
        title: 'A City with Ancient Plumbing',
        body: 'The ancient Indus Valley city of Mohenjo-daro had organized streets, wells, bathrooms, and sophisticated drainage systems.',
        coinReward: 25,
      },
      {
        id: 'history-5',
        topic: 'Ancient Libraries',
        title: 'The Library of Alexandria',
        body: 'The famous Library of Alexandria was part of a larger scholarly institution that attracted researchers from across the ancient Mediterranean world.',
        coinReward: 20,
      },
      {
        id: 'history-6',
        topic: 'Ancient India',
        title: 'The Iron Pillar Mystery',
        body: 'The Iron Pillar of Delhi has resisted severe atmospheric corrosion for centuries, thanks partly to the protective characteristics of its iron and surface chemistry.',
        coinReward: 30,
      },
    ],
  },
  {
    themeTitle: 'Ocean Mysteries and Deep-Sea Life',
    setCompletionBonus: 120,
    entries: [
      {
        id: 'ocean-1',
        topic: 'Oceanography',
        title: 'The Deep Scattering Layer',
        body: 'Marine organisms migrate vertically by hundreds of meters every day, creating one of the largest daily migrations of animals on Earth.',
        coinReward: 20,
      },
      {
        id: 'ocean-2',
        topic: 'Physics',
        title: 'Pressure Beneath the Waves',
        body: 'Water pressure increases by roughly one atmosphere for every 10 metres of seawater depth.',
        coinReward: 20,
      },
      {
        id: 'ocean-3',
        topic: 'Acoustics',
        title: 'Sound Travels Faster Underwater',
        body: 'Sound travels approximately four times faster in seawater than in air under typical conditions.',
        coinReward: 25,
      },
      {
        id: 'ocean-4',
        topic: 'Marine Biology',
        title: 'The Immortal Jellyfish',
        body: 'Turritopsis dohrnii can revert from its adult stage to an earlier life stage under certain conditions, potentially repeating its life cycle.',
        coinReward: 30,
      },
      {
        id: 'ocean-5',
        topic: 'Bioluminescence',
        title: 'Living Lights in the Darkness',
        body: 'Many deep-sea organisms produce their own light through chemical reactions, using it for hunting, communication, or camouflage.',
        coinReward: 25,
      },
      {
        id: 'ocean-6',
        topic: 'Topography',
        title: 'Earth Has an Underwater Mountain Chain',
        body: 'The global mid-ocean ridge system forms the longest continuous mountain chain on Earth, stretching across the ocean basins.',
        coinReward: 30,
      },
    ],
  },
  {
    themeTitle: 'Physics That Breaks Your Intuition',
    setCompletionBonus: 120,
    entries: [
      {
        id: 'physics-1',
        topic: 'Relativity',
        title: 'Time Moves Differently',
        body: 'Time passes at slightly different rates for clocks at different gravitational potentials, a phenomenon measured using extremely precise atomic clocks.',
        coinReward: 30,
      },
      {
        id: 'physics-2',
        topic: 'Quantum Physics',
        title: 'Particles Can Behave Like Waves',
        body: 'Experiments show that electrons and other particles can produce interference patterns, demonstrating their wave-like quantum behaviour.',
        coinReward: 25,
      },
      {
        id: 'physics-3',
        topic: 'Light',
        title: 'Nothing Beats Light in a Vacuum',
        body: 'Light travels through a vacuum at approximately 299,792 kilometres per second, the universal speed limit for information and matter.',
        coinReward: 20,
      },
      {
        id: 'physics-4',
        topic: 'Superconductivity',
        title: 'Electricity Without Resistance',
        body: 'Superconductors can carry electrical current with zero DC electrical resistance when operating in their superconducting state.',
        coinReward: 30,
      },
      {
        id: 'physics-5',
        topic: 'Thermodynamics',
        title: 'Cold Is the Absence of Heat',
        body: 'Absolute zero is the theoretical lower limit of temperature, where a system has its minimum possible thermal energy.',
        coinReward: 25,
      },
      {
        id: 'physics-6',
        topic: 'Magnetism',
        title: 'The Earth Is a Giant Magnet',
        body: 'Earth has a magnetic field generated largely by the movement of electrically conducting molten material in its outer core.',
        coinReward: 20,
      },
    ],
  },
  {
    themeTitle: 'Incredible Engineering and Inventions',
    setCompletionBonus: 120,
    entries: [
      {
        id: 'engineering-1',
        topic: 'Architecture',
        title: 'The Leaning Tower Was Never Meant to Lean',
        body: 'The Leaning Tower of Pisa began tilting during construction because its foundation rested on soft, unstable ground.',
        coinReward: 20,
      },
      {
        id: 'engineering-2',
        topic: 'Bridges',
        title: 'A Bridge That Breathes',
        body: 'Long bridges are designed with expansion joints and flexible components because materials expand and contract as temperatures change.',
        coinReward: 25,
      },
      {
        id: 'engineering-3',
        topic: 'Aviation',
        title: 'Aircraft Wings Are Not Flat',
        body: 'The shape and angle of aircraft wings help generate lift by changing the airflow and pressure distribution around them.',
        coinReward: 20,
      },
      {
        id: 'engineering-4',
        topic: 'Space Engineering',
        title: 'The ISS Is Moving at Incredible Speed',
        body: 'The International Space Station travels at roughly 28,000 kilometres per hour, completing an orbit around Earth about every 90 minutes.',
        coinReward: 30,
      },
      {
        id: 'engineering-5',
        topic: 'Elevators',
        title: 'The Elevator Safety Breakthrough',
        body: 'Elisha Otis demonstrated a safety mechanism in 1854 that helped prevent elevators from falling if their lifting cable failed.',
        coinReward: 25,
      },
      {
        id: 'engineering-6',
        topic: 'Materials',
        title: 'Glass Is Not a Slow-Moving Liquid',
        body: 'Old window glass can appear thicker at the bottom because of historical manufacturing methods, not because glass flows like a liquid over centuries.',
        coinReward: 30,
      },
    ],
  },
  {
    themeTitle: 'Animals with Extraordinary Abilities',
    setCompletionBonus: 120,
    entries: [
      {
        id: 'creature-1',
        topic: 'Bats',
        title: 'Bats See with Sound',
        body: 'Many bats use echolocation, producing sounds and interpreting returning echoes to navigate and find prey in darkness.',
        coinReward: 25,
      },
      {
        id: 'creature-2',
        topic: 'Electric Eels',
        title: 'A Fish That Generates Electricity',
        body: 'Electric eels can generate powerful electrical discharges using specialized electric organs.',
        coinReward: 30,
      },
      {
        id: 'creature-3',
        topic: 'Geckos',
        title: 'Feet That Defy Gravity',
        body: 'Geckos climb smooth surfaces using millions of microscopic hair-like structures on their toes that create molecular attraction.',
        coinReward: 25,
      },
      {
        id: 'creature-4',
        topic: 'Archerfish',
        title: 'The Underwater Sharpshooter',
        body: 'Archerfish shoot jets of water at insects above the surface, knocking them into the water to eat.',
        coinReward: 30,
      },
      {
        id: 'creature-5',
        topic: 'Wood Frogs',
        title: 'A Frog That Survives Freezing',
        body: 'Wood frogs can survive partial freezing during winter by producing glucose that helps protect their cells.',
        coinReward: 30,
      },
      {
        id: 'creature-6',
        topic: 'Pistol Shrimp',
        title: 'The Shrimp with a Sonic Weapon',
        body: 'Pistol shrimp snap a specialized claw so quickly that the resulting cavitation bubble produces a loud shockwave.',
        coinReward: 30,
      },
    ],
  },
  {
    themeTitle: 'Mathematics Is Full of Surprises',
    setCompletionBonus: 120,
    entries: [
      {
        id: 'math-1',
        topic: 'Number Theory',
        title: 'The Number That Never Ends',
        body: 'Pi is irrational, meaning its decimal expansion continues forever without repeating in a fixed pattern.',
        coinReward: 20,
      },
      {
        id: 'math-2',
        topic: 'Probability',
        title: 'The Birthday Paradox',
        body: 'In a group of just 23 randomly selected people, the probability that at least two share a birthday is greater than 50 percent.',
        coinReward: 30,
      },
      {
        id: 'math-3',
        topic: 'Infinity',
        title: 'Some Infinities Are Bigger',
        body: 'The set of real numbers is uncountably infinite, while the set of natural numbers is countably infinite.',
        coinReward: 30,
      },
      {
        id: 'math-4',
        topic: 'Topology',
        title: 'A Donut and a Coffee Mug',
        body: 'In topology, a donut-shaped object and a mug with one handle are equivalent because each has one hole.',
        coinReward: 25,
      },
      {
        id: 'math-5',
        topic: 'Geometry',
        title: 'Triangles on a Sphere',
        body: 'A triangle drawn on a sphere can have three right angles, unlike a triangle in ordinary flat Euclidean geometry.',
        coinReward: 25,
      },
      {
        id: 'math-6',
        topic: 'Number Patterns',
        title: 'A Number That Repeats Itself',
        body: 'The number 142857 is cyclic: multiplying it by 2, 3, 4, 5, or 6 produces rotations of the same six digits.',
        coinReward: 30,
      },
    ],
  },
  {
    themeTitle: 'The Hidden World of Computers',
    setCompletionBonus: 120,
    entries: [
      {
        id: 'computer-1',
        topic: 'Algorithms',
        title: 'Binary Search Halves the Problem',
        body: 'Binary search can locate an item in a sorted collection of a million entries in around 20 comparisons.',
        coinReward: 20,
      },
      {
        id: 'computer-2',
        topic: 'Information Theory',
        title: 'Redundancy Saves Data',
        body: 'Error-correcting codes add carefully designed redundancy so computers can detect or correct certain corrupted bits.',
        coinReward: 25,
      },
      {
        id: 'computer-3',
        topic: 'Hardware',
        title: 'Your CPU Loves Nearby Memory',
        body: 'Modern processors use caches because accessing nearby or recently used data is usually much faster than accessing main memory.',
        coinReward: 25,
      },
      {
        id: 'computer-4',
        topic: 'Cryptography',
        title: 'The Avalanche Effect',
        body: 'A well-designed cryptographic hash function changes roughly half its output bits when a single input bit changes.',
        coinReward: 30,
      },
      {
        id: 'computer-5',
        topic: 'Operating Systems',
        title: 'Your Computer Runs Many Programs at Once',
        body: 'An operating system rapidly schedules CPU time among processes and threads, creating the appearance of simultaneous execution.',
        coinReward: 25,
      },
      {
        id: 'computer-6',
        topic: 'Distributed Systems',
        title: 'Why Retrying Can Be Dangerous',
        body: 'An idempotent operation produces the same intended state when repeated, making it especially useful in unreliable distributed systems.',
        coinReward: 30,
      },
    ],
  },
  {
    themeTitle: 'Geography That Sounds Impossible',
    setCompletionBonus: 120,
    entries: [
      {
        id: 'geo-1',
        topic: 'Antarctica',
        title: 'The Largest Desert Is Frozen',
        body: 'Antarctica is the largest desert on Earth because deserts are defined by low precipitation, not by high temperatures.',
        coinReward: 25,
      },
      {
        id: 'geo-2',
        topic: 'Africa',
        title: 'Africa Can Fit Several Countries',
        body: 'The true area of Africa is so large that the United States, China, India, and several European countries could fit inside it.',
        coinReward: 25,
      },
      {
        id: 'geo-3',
        topic: 'Mountains',
        title: 'Mount Everest Is Not the Tallest from Base to Peak',
        body: 'Measured from its underwater base to its summit, Mauna Kea in Hawaii is taller than Mount Everest.',
        coinReward: 30,
      },
      {
        id: 'geo-4',
        topic: 'Lakes',
        title: 'A Lake That Holds Ancient Water',
        body: "Lake Baikal in Siberia is the world's deepest freshwater lake and contains roughly one-fifth of the world's unfrozen surface freshwater.",
        coinReward: 30,
      },
      {
        id: 'geo-5',
        topic: 'Rivers',
        title: 'A River That Flows Underground',
        body: 'The Puerto Princesa Underground River in the Philippines flows through a limestone cave system before reaching the sea.',
        coinReward: 25,
      },
      {
        id: 'geo-6',
        topic: 'Continents',
        title: 'New Zealand Sits on a Hidden Continent',
        body: 'Most of the geological continent Zealandia lies underwater, with New Zealand and New Caledonia forming its most visible parts.',
        coinReward: 30,
      },
    ],
  },
  {
    themeTitle: 'Psychology and the Strange Human Mind',
    setCompletionBonus: 120,
    entries: [
      {
        id: 'mind-1',
        topic: 'Memory',
        title: 'Your Memories Are Not Videos',
        body: 'Human memory is reconstructive, meaning recalling an event can involve rebuilding details rather than replaying an exact recording.',
        coinReward: 25,
      },
      {
        id: 'mind-2',
        topic: 'Perception',
        title: 'Your Brain Predicts What You See',
        body: 'The brain combines incoming sensory information with expectations and previous experience to interpret the world.',
        coinReward: 25,
      },
      {
        id: 'mind-3',
        topic: 'Sleep',
        title: 'Your Brain Is Busy While You Sleep',
        body: 'During sleep, the brain remains active and participates in memory processing, emotional regulation, and other important functions.',
        coinReward: 20,
      },
      {
        id: 'mind-4',
        topic: 'Attention',
        title: 'You Can Miss the Obvious',
        body: 'Inattentional blindness occurs when people fail to notice an unexpected object because their attention is focused elsewhere.',
        coinReward: 30,
      },
      {
        id: 'mind-5',
        topic: 'Decision Making',
        title: 'Too Many Choices Can Be Exhausting',
        body: 'Research on choice overload suggests that having more options can sometimes make decisions harder, although the effect depends on context.',
        coinReward: 25,
      },
      {
        id: 'mind-6',
        topic: 'Neuroscience',
        title: 'Your Brain Changes with Practice',
        body: 'Neuroplasticity allows the brain to change its connections and organization in response to learning and experience.',
        coinReward: 30,
      },
    ],
  },
  {
    themeTitle: 'Plants Are More Interesting Than You Think',
    setCompletionBonus: 120,
    entries: [
      {
        id: 'plant-1',
        topic: 'Botany',
        title: 'Bamboo Can Grow Astonishingly Fast',
        body: 'Certain bamboo species can grow close to a metre in a single day under ideal conditions.',
        coinReward: 25,
      },
      {
        id: 'plant-2',
        topic: 'Carnivorous Plants',
        title: 'The Venus Flytrap Counts',
        body: 'A Venus flytrap usually needs two trigger-hair stimulations within a short interval to activate its snapping response.',
        coinReward: 30,
      },
      {
        id: 'plant-3',
        topic: 'Botany',
        title: 'The Largest Flower Has a Terrible Smell',
        body: "Rafflesia arnoldii produces one of the world's largest individual flowers and smells like rotting flesh to attract pollinating flies.",
        coinReward: 25,
      },
      {
        id: 'plant-4',
        topic: 'Tree Biology',
        title: 'Trees Have Underground Partners',
        body: 'Many trees form partnerships with mycorrhizal fungi, which help them absorb nutrients and water from the soil.',
        coinReward: 25,
      },
      {
        id: 'plant-5',
        topic: 'Seed Dispersal',
        title: 'Coconuts Can Travel Across Oceans',
        body: 'Coconuts have fibrous, water-resistant husks that allow them to float and remain viable during long journeys across seawater.',
        coinReward: 20,
      },
      {
        id: 'plant-6',
        topic: 'Plant Movement',
        title: 'Plants Can Move Without Muscles',
        body: 'The sensitive plant Mimosa pudica folds its leaves when touched through rapid changes in water pressure inside specialized cells.',
        coinReward: 30,
      },
    ],
  },
  {
    themeTitle: 'Inventions That Changed Everything',
    setCompletionBonus: 120,
    entries: [
      {
        id: 'invention-1',
        topic: 'Printing',
        title: 'Books Once Took Months to Copy',
        body: 'Movable-type printing helped make written material faster and cheaper to reproduce than copying every page by hand.',
        coinReward: 25,
      },
      {
        id: 'invention-2',
        topic: 'Communication',
        title: 'The First Webcam Watched Coffee',
        body: 'One of the earliest webcams was set up at the University of Cambridge to let researchers check whether a coffee pot was full.',
        coinReward: 30,
      },
      {
        id: 'invention-3',
        topic: 'Photography',
        title: 'The First Permanent Photograph Took Hours',
        body: 'One of the earliest surviving permanent photographs, made by Nicéphore Niépce, required an exposure lasting many hours.',
        coinReward: 30,
      },
      {
        id: 'invention-4',
        topic: 'Medicine',
        title: 'The Accidental Discovery of Penicillin',
        body: 'Alexander Fleming discovered penicillin in 1928 after noticing that mould had inhibited bacterial growth on a laboratory plate.',
        coinReward: 25,
      },
      {
        id: 'invention-5',
        topic: 'Technology',
        title: 'The First Computer Mouse Was Wooden',
        body: "Douglas Engelbart's early computer mouse prototype, demonstrated in the 1960s, had a wooden casing and two wheels.",
        coinReward: 25,
      },
      {
        id: 'invention-6',
        topic: 'Internet History',
        title: 'The First Internet Message Crashed',
        body: 'In 1969, researchers attempted to send the word LOGIN between computers on ARPANET, but the system crashed after the first two letters.',
        coinReward: 30,
      },
    ],
  },
  {
    themeTitle: 'Extreme Weather and Natural Disasters',
    setCompletionBonus: 120,
    entries: [
      {
        id: 'weather-1',
        topic: 'Lightning',
        title: 'Lightning Is Hotter Than the Sun',
        body: 'A lightning channel can reach temperatures around 30,000 kelvin, hotter than the surface of the Sun.',
        coinReward: 25,
      },
      {
        id: 'weather-2',
        topic: 'Rain',
        title: 'It Has Rained Diamonds on a Planet',
        body: 'Scientists suspect that the extreme pressures inside Uranus and Neptune may allow carbon to form diamond-like structures deep within them.',
        coinReward: 30,
      },
      {
        id: 'weather-3',
        topic: 'Snow',
        title: 'Snowflakes Are Not Always Perfectly Unique',
        body: 'Snowflakes develop intricate patterns based on temperature and humidity, although simple snow crystals can look remarkably similar.',
        coinReward: 20,
      },
      {
        id: 'weather-4',
        topic: 'Volcanoes',
        title: 'Volcanic Lightning Exists',
        body: 'Volcanic eruptions can produce lightning when ash particles collide and become electrically charged.',
        coinReward: 30,
      },
      {
        id: 'weather-5',
        topic: 'Tornadoes',
        title: 'Tornadoes Can Have Multiple Vortices',
        body: 'Some powerful tornadoes contain smaller subvortices rotating around a larger central circulation.',
        coinReward: 25,
      },
      {
        id: 'weather-6',
        topic: 'Atmosphere',
        title: 'Earth Has a River in the Sky',
        body: 'Atmospheric rivers are long, narrow regions of concentrated water vapour that transport enormous amounts of moisture through the atmosphere.',
        coinReward: 30,
      },
    ],
  },
  {
    themeTitle: 'The Most Unusual Places on Earth',
    setCompletionBonus: 120,
    entries: [
      {
        id: 'place-1',
        topic: 'Ethiopia',
        title: 'A Landscape That Looks Alien',
        body: 'The Danakil Depression contains colourful hydrothermal pools, salt formations, and volcanic landscapes shaped by extreme geological activity.',
        coinReward: 25,
      },
      {
        id: 'place-2',
        topic: 'Bolivia',
        title: 'The World’s Largest Mirror',
        body: 'Bolivia’s Salar de Uyuni becomes a gigantic natural mirror when a thin layer of water covers its salt surface.',
        coinReward: 25,
      },
      {
        id: 'place-3',
        topic: 'Venezuela',
        title: 'A Waterfall Taller Than Skyscrapers',
        body: 'Angel Falls in Venezuela drops approximately 979 metres, making it the world’s highest uninterrupted waterfall.',
        coinReward: 30,
      },
      {
        id: 'place-4',
        topic: 'Turkey',
        title: 'An Entire Underground City',
        body: 'Derinkuyu in Cappadocia is an ancient underground city with multiple levels of rooms, storage spaces, and ventilation shafts.',
        coinReward: 30,
      },
      {
        id: 'place-5',
        topic: 'Iceland',
        title: 'A Country Between Two Continents',
        body: 'Iceland lies across the boundary between the North American and Eurasian tectonic plates.',
        coinReward: 20,
      },
      {
        id: 'place-6',
        topic: 'Chile',
        title: 'The Driest Non-Polar Desert',
        body: 'The Atacama Desert in Chile is among the driest non-polar regions on Earth, with some locations receiving almost no measurable rainfall for years.',
        coinReward: 30,
      },
    ],
  },
  {
    themeTitle: 'Amazing Discoveries in Biology',
    setCompletionBonus: 120,
    entries: [
      {
        id: 'biology-1',
        topic: 'Genetics',
        title: 'Humans Share Much of Their DNA',
        body: 'Humans share approximately 99.9 percent of their DNA sequence with one another.',
        coinReward: 20,
      },
      {
        id: 'biology-2',
        topic: 'Microbiology',
        title: 'Your Body Hosts Trillions of Microbes',
        body: 'Your body is home to vast communities of bacteria, fungi, viruses, and other microorganisms that make up the human microbiome.',
        coinReward: 25,
      },
      {
        id: 'biology-3',
        topic: 'Tardigrades',
        title: 'The Tiny Animals That Survive Extremes',
        body: 'Tardigrades can enter a dehydrated state called tun, allowing some species to survive extreme conditions for extended periods.',
        coinReward: 30,
      },
      {
        id: 'biology-4',
        topic: 'Fungi',
        title: 'The Largest Known Organism',
        body: 'A giant honey fungus in Oregon spreads across several square kilometres underground and is considered one of the largest known organisms by area.',
        coinReward: 30,
      },
      {
        id: 'biology-5',
        topic: 'Regeneration',
        title: 'The Axolotl Can Regrow Limbs',
        body: 'Axolotls can regenerate entire limbs and repair parts of their spinal cord, heart, and other tissues.',
        coinReward: 30,
      },
      {
        id: 'biology-6',
        topic: 'Evolution',
        title: 'Whales Have Ancient Land-Dwelling Ancestors',
        body: 'Fossil evidence shows that modern whales evolved from four-legged land mammals that gradually adapted to life in water.',
        coinReward: 25,
      },
    ],
  },
  {
    themeTitle: 'Food Science and Delicious Oddities',
    setCompletionBonus: 120,
    entries: [
      {
        id: 'food-1',
        topic: 'Botany',
        title: 'Bananas Are Technically Berries',
        body: 'Botanically, bananas qualify as berries, while strawberries do not meet the botanical definition of a true berry.',
        coinReward: 25,
      },
      {
        id: 'food-2',
        topic: 'Chemistry',
        title: 'Why Onions Make You Cry',
        body: 'Cutting onions releases compounds that eventually form an irritating gas which reacts with moisture in your eyes.',
        coinReward: 20,
      },
      {
        id: 'food-3',
        topic: 'Food Preservation',
        title: 'Honey Can Last for Thousands of Years',
        body: 'Honey resists spoilage because of its low water content, acidity, and antimicrobial properties when properly sealed.',
        coinReward: 25,
      },
      {
        id: 'food-4',
        topic: 'Chemistry',
        title: 'Pineapple Can Make Your Mouth Tingle',
        body: 'Pineapple contains bromelain, a group of enzymes that break down proteins and can contribute to the tingling sensation when eating fresh pineapple.',
        coinReward: 25,
      },
      {
        id: 'food-5',
        topic: 'Food Science',
        title: 'Popcorn Is a Tiny Pressure Explosion',
        body: 'Water inside a popcorn kernel turns into steam when heated, building pressure until the hard outer shell bursts.',
        coinReward: 25,
      },
      {
        id: 'food-6',
        topic: 'Botany',
        title: 'Cashews Grow Outside Their Fruit',
        body: 'A cashew nut grows attached to the bottom of a fleshy structure called a cashew apple.',
        coinReward: 30,
      },
    ],
  },
  {
    themeTitle: 'Incredible Mysteries of the Universe',
    setCompletionBonus: 120,
    entries: [
      {
        id: 'universe-1',
        topic: 'Black Holes',
        title: 'Black Holes Can Bend Time',
        body: 'Strong gravitational fields near black holes cause time to pass more slowly relative to distant observers.',
        coinReward: 30,
      },
      {
        id: 'universe-2',
        topic: 'Cosmology',
        title: 'The Universe Is Still Expanding',
        body: 'Distant galaxies are generally moving away from one another as space itself expands, with the expansion currently accelerating.',
        coinReward: 25,
      },
      {
        id: 'universe-3',
        topic: 'Stars',
        title: 'You Are Made of Ancient Stars',
        body: 'Many elements in your body, including carbon, oxygen, and iron, were formed through earlier generations of stars and stellar explosions.',
        coinReward: 30,
      },
      {
        id: 'universe-4',
        topic: 'Cosmic Background',
        title: 'The Universe Has an Afterglow',
        body: 'The cosmic microwave background is ancient radiation released when the early universe became transparent, approximately 380,000 years after the Big Bang.',
        coinReward: 30,
      },
      {
        id: 'universe-5',
        topic: 'Exoplanets',
        title: 'Planets Exist Outside Our Solar System',
        body: 'Astronomers have confirmed thousands of exoplanets orbiting stars beyond our Sun, including worlds with surprisingly diverse conditions.',
        coinReward: 20,
      },
      {
        id: 'universe-6',
        topic: 'Space-Time',
        title: 'Space Can Carry Ripples',
        body: 'Gravitational waves are ripples in spacetime produced by accelerating massive objects, such as merging black holes.',
        coinReward: 30,
      },
    ],
  },
  {
    themeTitle: 'History’s Most Unexpected Coincidences',
    setCompletionBonus: 120,
    entries: [
      {
        id: 'coincidence-1',
        topic: 'American History',
        title: 'Two Presidents Died on the Same Date',
        body: 'John Adams and Thomas Jefferson, both former US presidents and major figures in the American Revolution, died on July 4, 1826.',
        coinReward: 30,
      },
      {
        id: 'coincidence-2',
        topic: 'Literature',
        title: 'A Novel Predicted a Real Ship Disaster',
        body: 'Morgan Robertson published the novella Futility in 1898, featuring a fictional ship called Titan that sank after hitting an iceberg, years before the Titanic disaster.',
        coinReward: 30,
      },
      {
        id: 'coincidence-3',
        topic: 'Ancient History',
        title: 'Oxford Is Older Than the Aztec Empire',
        body: 'Teaching existed at Oxford by 1096, centuries before the Aztec Empire rose to power in central Mexico.',
        coinReward: 25,
      },
      {
        id: 'coincidence-4',
        topic: 'Modern History',
        title: 'The Eiffel Tower Was Once Temporary',
        body: 'The Eiffel Tower was originally constructed for the 1889 Paris Exposition and was intended to stand for only about 20 years.',
        coinReward: 25,
      },
      {
        id: 'coincidence-5',
        topic: 'Technology History',
        title: 'The First Text Message Said Merry Christmas',
        body: 'The first SMS message was sent in December 1992 and contained the words Merry Christmas.',
        coinReward: 25,
      },
      {
        id: 'coincidence-6',
        topic: 'World History',
        title: 'The Shortest War in Recorded History',
        body: 'The Anglo-Zanzibar War of 1896 is widely regarded as the shortest recorded war in history.',
        coinReward: 30,
      },
    ],
  },
  {
    themeTitle: 'Sounds, Music and the Science of Hearing',
    setCompletionBonus: 120,
    entries: [
      {
        id: 'sound-1',
        topic: 'Acoustics',
        title: 'Silence Is Not Always Silent',
        body: 'Even in an extremely quiet room, you may hear sounds produced by your own body, including blood flow and internal physiological activity.',
        coinReward: 20,
      },
      {
        id: 'sound-2',
        topic: 'Animal Communication',
        title: 'Elephants Can Communicate Below Human Hearing',
        body: 'Elephants produce low-frequency sounds called infrasound that can travel long distances through the environment.',
        coinReward: 30,
      },
      {
        id: 'sound-3',
        topic: 'Music',
        title: 'Your Brain Predicts the Next Note',
        body: 'The brain constantly uses patterns and expectations to anticipate musical rhythms, melodies, and changes.',
        coinReward: 25,
      },
      {
        id: 'sound-4',
        topic: 'Acoustics',
        title: 'Sound Cannot Travel Through a Vacuum',
        body: 'Sound needs a material medium such as air, water, or solids to travel, which is why outer space is effectively silent.',
        coinReward: 20,
      },
      {
        id: 'sound-5',
        topic: 'Animal Biology',
        title: 'Dolphins Have Individual Signature Whistles',
        body: 'Bottlenose dolphins develop distinctive signature whistles that help identify and communicate with one another.',
        coinReward: 30,
      },
      {
        id: 'sound-6',
        topic: 'Physics',
        title: 'A Sonic Boom Is Not Just One Bang',
        body: 'A sonic boom is produced when shock waves from an object travelling faster than sound reach an observer.',
        coinReward: 25,
      },
    ],
  },
  {
    themeTitle: 'Technology That Changed the Modern World',
    setCompletionBonus: 120,
    entries: [
      {
        id: 'tech-1',
        topic: 'Internet',
        title: 'The Internet and the Web Are Different',
        body: 'The internet is the global network infrastructure, while the World Wide Web is a service that uses it to access linked documents and resources.',
        coinReward: 20,
      },
      {
        id: 'tech-2',
        topic: 'GPS',
        title: 'GPS Needs Einstein',
        body: 'GPS satellite clocks require relativistic corrections because both their speed and weaker orbital gravity affect how time passes.',
        coinReward: 30,
      },
      {
        id: 'tech-3',
        topic: 'Computing History',
        title: 'The First Computer Bug Was an Actual Moth',
        body: 'In 1947, engineers found a moth trapped in a Harvard Mark II computer relay and recorded it in their logbook.',
        coinReward: 30,
      },
      {
        id: 'tech-4',
        topic: 'Data Storage',
        title: 'DNA Can Store Digital Information',
        body: 'Scientists have demonstrated that digital information can be encoded into synthetic DNA and later recovered by sequencing it.',
        coinReward: 30,
      },
      {
        id: 'tech-5',
        topic: 'Robotics',
        title: 'Robots Can Learn by Watching',
        body: 'Some modern robotics systems use imitation learning to acquire tasks by observing demonstrations rather than relying entirely on manually programmed instructions.',
        coinReward: 25,
      },
      {
        id: 'tech-6',
        topic: 'Artificial Intelligence',
        title: 'AI Can Generate Entirely New Images',
        body: 'Diffusion models can generate images by learning patterns in training data and gradually transforming random noise into a structured image.',
        coinReward: 25,
      },
    ],
  },
];

export function getStreakMultiplier(streakDays: number): number {
  const safeStreak = Math.max(1, Math.floor(streakDays));
  if (safeStreak >= 7) {
    return 1.5;
  }
  if (safeStreak >= 3) {
    return 1.25;
  }
  return 1.0;
}

export function buildDailyFactPack(rng: SeededRng, keyCount: number): DailyFactPack {
  const theme = rng.pick(FACT_THEMES);
  const shuffled = rng.shuffle(theme.entries);
  const clampedCount = Math.max(1, Math.min(keyCount, shuffled.length));
  const selected = shuffled.slice(0, clampedCount);

  const facts: FactCard[] = selected.map((entry, idx) => ({
    id: `${entry.id}-slot-${idx}`,
    topic: entry.topic,
    title: entry.title,
    body: entry.body,
    coinReward: entry.coinReward,
  }));

  return {
    themeTitle: theme.themeTitle,
    facts,
    setCompletionBonus: theme.setCompletionBonus,
  };
}

export function resolveKeyUnlock(params: {
  factId: string | undefined;
  facts: readonly FactCard[];
  unlockedFactIds: readonly string[];
  setBonusClaimed: boolean;
  setCompletionBonus: number;
  streakDays: number;
}): KeyResolutionResult {
  const multiplier = getStreakMultiplier(params.streakDays);
  const unlockedSet = new Set(params.unlockedFactIds);

  if (params.factId) {
    const matchedFact = params.facts.find((fact) => fact.id === params.factId);
    if (matchedFact && !unlockedSet.has(matchedFact.id)) {
      const nextUnlocked = [...params.unlockedFactIds, matchedFact.id];
      const allUnlocked =
        params.facts.length > 0 && params.facts.every((fact) => nextUnlocked.includes(fact.id));

      let totalCoins = Math.round(matchedFact.coinReward * multiplier);
      let setJustCompleted = false;
      let nextSetBonusClaimed = params.setBonusClaimed;

      if (allUnlocked && !params.setBonusClaimed) {
        totalCoins += Math.round(params.setCompletionBonus * multiplier);
        setJustCompleted = true;
        nextSetBonusClaimed = true;
      }

      return {
        unlockedFact: matchedFact,
        coinsAwarded: totalCoins,
        overflowKeyConverted: false,
        setJustCompleted,
        updatedUnlockedFactIds: nextUnlocked,
        updatedSetBonusClaimed: nextSetBonusClaimed,
      };
    }
  }

  // Either no linked fact ID or that fact was already unlocked: convert key into bonus coins.
  const allUnlocked =
    params.facts.length > 0 && params.facts.every((fact) => unlockedSet.has(fact.id));
  let totalCoins = Math.round(OVERFLOW_KEY_COINS * multiplier);
  let setJustCompleted = false;
  let nextSetBonusClaimed = params.setBonusClaimed;

  if (allUnlocked && !params.setBonusClaimed) {
    totalCoins += Math.round(params.setCompletionBonus * multiplier);
    setJustCompleted = true;
    nextSetBonusClaimed = true;
  }

  return {
    unlockedFact: null,
    coinsAwarded: totalCoins,
    overflowKeyConverted: true,
    setJustCompleted,
    updatedUnlockedFactIds: [...params.unlockedFactIds],
    updatedSetBonusClaimed: nextSetBonusClaimed,
  };
}
