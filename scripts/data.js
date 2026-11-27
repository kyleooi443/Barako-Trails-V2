/* ==========================================================================
   BARAKO TRAILS — data.js
   Static content: destinations, journey stops, stamps, challenges, credits.
   Coordinates were checked against OpenStreetMap (Nominatim) in Nov 2026.
   ========================================================================== */

window.Barako = window.Barako || {};

(function (B) {
  'use strict';

  B.categories = {
    beaches:   { label: 'Beaches',              color: '#D98250' },
    heritage:  { label: 'Heritage',             color: '#A9552E' },
    mountains: { label: 'Mountains & Peaks',    color: '#1B5E5B' },
    dive:      { label: 'Dive Spots',           color: '#1E4E79' },
    food:      { label: 'Food & Local Culture', color: '#4A2C20' }
  };

  /* Soundscapes are synthesized in the browser by audio.js (no third-party
     recordings are bundled). Each entry names a synth recipe. */
  B.soundscapes = {
    waves:      { title: 'Shoreline swell',        synth: 'waves' },
    underwater: { title: 'Below the surface',      synth: 'underwater' },
    ridge:      { title: 'Ridge wind & birds',     synth: 'ridge' },
    lake:       { title: 'Lake lapping',           synth: 'lake' },
    bells:      { title: 'Church bell, quiet street', synth: 'bells' },
    kettle:     { title: 'Pot on a low simmer',    synth: 'kettle' }
  };

  /** @type {Array<Destination>} map destinations (id shared across Journey, Map, Passport, Memories) */
  B.destinations = [
    {
      id: 'caleruega',
      name: 'Caleruega Church',
      municipality: 'Nasugbu',
      category: 'heritage',
      latitude: 14.0715, longitude: 120.8359,
      image: 'assets/images/dest-caleruega.jpg',
      imageAlt: 'The brick Transfiguration Chapel at Caleruega framed by pine trees',
      description: 'A hillside chapel complex in Barangay Kaylaway, kept by the Dominicans and named after Caleruega in Spain, the birthplace of St. Dominic. The brick Transfiguration Chapel, its gardens and the cool ridge air have made it one of the most sought-after wedding venues near Tagaytay.',
      highlights: ['The brick Transfiguration Chapel', 'Landscaped gardens on the slope', 'Along the Tagaytay–Nasugbu road'],
      soundscape: 'bells'
    },
    {
      id: 'taal-heritage',
      name: 'Taal Heritage Town',
      municipality: 'Taal',
      category: 'heritage',
      latitude: 13.8807, longitude: 120.9248,
      image: 'assets/images/culture-agoncillo.jpg',
      imageAlt: 'The Marcela Agoncillo Ancestral House in Taal with its capiz windows',
      description: 'An old trading town of coral-stone walls, capiz windows and ancestral houses, crowned by the Minor Basilica of St. Martin of Tours. People still live in the old houses — walk slowly and look up.',
      highlights: ['Minor Basilica of St. Martin of Tours', 'Marcela Agoncillo Ancestral House', 'Balisong, the folding knife tied to the town'],
      soundscape: 'bells'
    },
    {
      id: 'taal-volcano',
      name: 'Taal Volcano Viewpoint',
      municipality: 'Talisay',
      category: 'mountains',
      latitude: 14.0937, longitude: 121.0206,
      image: 'assets/images/dest-taal.jpg',
      imageAlt: 'Taal Volcano crater lake ringed by green slopes',
      description: 'From the lakeshore at Talisay, Volcano Island rises out of Taal Lake. The island is a Permanent Danger Zone — enjoy it from the shore and check PHIVOLCS advisories before you travel.',
      highlights: ['Views across Taal Lake to Volcano Island', 'Lakeside eateries along the shore', 'Check PHIVOLCS alert levels first'],
      soundscape: 'lake'
    },
    {
      id: 'maculot',
      name: 'Mt. Maculot',
      municipality: 'Cuenca',
      category: 'mountains',
      latitude: 13.9209, longitude: 121.0517,
      image: 'assets/images/dest-maculot.jpg',
      imageAlt: 'The forested peak of Mt. Maculot under scattered clouds',
      description: 'A favourite day hike rising above the town of Cuenca. Its rocky outcrop, known to hikers as the Rockies, looks straight out over Taal Lake and Volcano Island.',
      highlights: ['The Rockies viewpoint over Taal Lake', 'Trailhead in Cuenca town', 'Register with local guides before climbing'],
      soundscape: 'ridge'
    },
    {
      id: 'anilao',
      name: 'Anilao',
      municipality: 'Mabini',
      category: 'dive',
      latitude: 13.7608, longitude: 120.9280,
      image: 'assets/images/exp-islands.jpg',
      imageAlt: 'Outrigger boats moored off the shore of Anilao',
      description: 'The coast of Mabini faces the Verde Island Passage, which marine scientists have described as a centre of shore-fish diversity. Anilao is known among divers for macro and muck diving — nudibranchs, frogfish and reef life a few metres from shore.',
      highlights: ['Macro and muck diving', 'Dive resorts along the coast', 'Boats out to Tingloy’s islands'],
      soundscape: 'underwater'
    },
    {
      id: 'laiya',
      name: 'Laiya Beach',
      municipality: 'San Juan',
      category: 'beaches',
      latitude: 13.6727, longitude: 121.3967,
      image: 'assets/images/dest-laiya.jpg',
      imageAlt: 'The long pale-sand shore of Laiya with forested hills behind',
      description: 'A long stretch of pale sand on San Juan’s coast, lined with resorts and backed by green hills. A popular weekend escape on the eastern side of the province.',
      highlights: ['Long, walkable shoreline', 'Resorts and day-use beaches', 'Calm mornings for a swim'],
      soundscape: 'waves'
    },
    {
      id: 'fortune',
      name: 'Fortune Island',
      municipality: 'Nasugbu',
      category: 'beaches',
      latitude: 14.0567, longitude: 120.4917,
      image: 'assets/images/dest-fortune.jpg',
      imageAlt: 'Greek-style columns on a limestone cliff above the sea at Fortune Island',
      description: 'A small island off Nasugbu’s coast, known for its Greek-style columns — the remains of a former resort — standing on limestone cliffs above clear water.',
      highlights: ['Greek-style columns on the cliff', 'Clear water for snorkelling', 'Reached by boat from Nasugbu'],
      soundscape: 'waves'
    },
    {
      id: 'sombrero',
      name: 'Sombrero Island',
      municipality: 'Tingloy',
      category: 'dive',
      latitude: 13.6982, longitude: 120.8291,
      image: 'assets/images/dest-masasa.jpg',
      imageAlt: 'Clear turquoise water at Masasa Beach in Tingloy',
      imageNote: 'Photo: Masasa Beach, also in Tingloy. A licensed photograph of Sombrero Island itself is not bundled yet.',
      description: 'A small islet in Tingloy named for its hat-like silhouette, and a regular stop for boats out of Anilao for snorkelling and diving.',
      highlights: ['Snorkelling and diving stop', 'Boat trips from Anilao', 'Part of the island municipality of Tingloy'],
      soundscape: 'underwater'
    },
    {
      id: 'lipa-barako',
      name: 'Kapeng Barako, Lipa',
      municipality: 'Lipa City',
      category: 'food',
      latitude: 13.9409, longitude: 121.1634,
      image: 'assets/images/food-kape.jpg',
      imageAlt: 'Coffee splashing out of an enamel mug beside dark roasted beans',
      description: 'Lipa is closely tied to kapeng barako — strong coffee from Coffea liberica, the large, irregular bean grown in Batangas. The name borrows the Tagalog word for a stud boar, a nod to its bold character.',
      highlights: ['Liberica coffee, strong and aromatic', 'Often sweetened with muscovado', 'Coffee shops around the city centre'],
      soundscape: 'kettle'
    }
  ];

  B.destinationById = function (id) {
    return B.destinations.find(function (d) { return d.id === id; }) || null;
  };

  /* Passport stamps — each requires a specific challenge, never a scroll-past. */
  B.stamps = [
    { id: 'nasugbu',       name: 'Nasugbu Coast',      challenge: 'scratch-fortune', requirement: 'Scratch away the mist to reveal Fortune Island.', mapId: 'fortune' },
    { id: 'taal-heritage', name: 'Taal Heritage Town', challenge: 'trivia-heritage', requirement: 'Answer all three heritage questions correctly.',   mapId: 'taal-heritage' },
    { id: 'barako',        name: 'Kapeng Barako',      challenge: 'brew-barako',     requirement: 'Brew a cup of barako in the right order.',          mapId: 'lipa-barako' },
    { id: 'taal-volcano',  name: 'Taal Volcano',       challenge: 'parallax-taal',   requirement: 'Identify all three layers of the Taal landscape.', mapId: 'taal-volcano' },
    { id: 'maculot',       name: 'Mt. Maculot',        challenge: 'trivia-maculot',  requirement: 'Answer both trail questions correctly.',           mapId: 'maculot' },
    { id: 'anilao',        name: 'Anilao',             challenge: 'listen-anilao',   requirement: 'Listen below the surface for 10 seconds.',          mapId: 'anilao' },
    { id: 'laiya',         name: 'Laiya',              challenge: 'locate-laiya',    requirement: 'Find Laiya on the map and tap its pin.',            mapId: 'laiya' }
  ];

  B.trivia = {
    'trivia-heritage': [
      {
        q: 'Marcela Agoncillo, born in Taal, is remembered for which act?',
        options: ['Sewing the first Philippine flag', 'Designing Taal Basilica', 'Founding the Sublian festival', 'Writing the national anthem'],
        answer: 0,
        explain: 'In Hong Kong in 1898, with her daughter Lorenza and Delfina Herbosa de Natividad, she sewed the flag raised in the Philippines that year. Her ancestral house in Taal is now a museum.'
      },
      {
        q: 'The balisong, the folding “butterfly knife”, is traditionally tied to which town?',
        options: ['Lipa', 'Taal', 'Nasugbu', 'Lemery'],
        answer: 1,
        explain: 'Balisong-making is closely associated with Taal, where a barangay also bears the name Balisong.'
      },
      {
        q: 'Taal’s hilltop basilica is dedicated to which saint?',
        options: ['St. Dominic', 'St. Joseph', 'St. Martin of Tours', 'St. John the Baptist'],
        answer: 2,
        explain: 'The Minor Basilica of St. Martin of Tours is often cited as one of the largest Catholic churches in Asia.'
      }
    ],
    'trivia-maculot': [
      {
        q: 'Mt. Maculot’s rocky viewpoint, the Rockies, looks out over which body of water?',
        options: ['Batangas Bay', 'Balayan Bay', 'Taal Lake', 'Laguna de Bay'],
        answer: 2,
        explain: 'From the Rockies, hikers look across Taal Lake toward Volcano Island.'
      },
      {
        q: 'Taal Lake is the only home of the tawilis. What is it?',
        options: ['A freshwater sardine', 'A lake bird', 'A native rice variety', 'A volcanic rock'],
        answer: 0,
        explain: 'Sardinella tawilis is endemic to Taal Lake and is regarded as the only freshwater sardine in the world. It is listed as endangered.'
      }
    ]
  };

  /* Brew Your Barako — one common home method. Order matters. */
  B.brewSteps = [
    { id: 'roast',  label: 'Roast the beans',      note: 'Liberica beans are roasted dark.' },
    { id: 'grind',  label: 'Grind them coarse',    note: 'A coarse grind suits a pot brew.' },
    { id: 'boil',   label: 'Bring water to a boil', note: 'The pot comes first.' },
    { id: 'steep',  label: 'Simmer the grounds',   note: 'Let them steep a few minutes.' },
    { id: 'strain', label: 'Strain into the cup',  note: 'A cloth strainer catches the grounds.' }
  ];

  /* Sample memories — clearly labelled demonstration content, not real users. */
  B.sampleMemories = [
    {
      id: 'sample-laiya',
      destination_id: 'laiya',
      coordinates: [13.6705, 121.3890],
      title: 'Sample memory: Morning at Laiya',
      caption: 'An example of how a memory pin appears on the map.',
      story: 'This is demonstration content written by the BARAKO team to show the memory format. Your own pins will appear alongside it.',
      image_url: 'assets/images/gallery-laiya-resorts.jpg',
      audio_type: 'synth',
      audio_url: 'waves',
      contributor_name: 'BARAKO sample',
      created_at: '2026-11-01T00:00:00.000Z',
      moderation_status: 'sample',
      sample: true
    },
    {
      id: 'sample-anilao',
      destination_id: 'anilao',
      coordinates: [13.7555, 120.9235],
      title: 'Sample memory: Sunset over the passage',
      caption: 'An example memory with a photo and a soundscape.',
      story: 'Demonstration content. Pin your own memory from any destination drawer, or drop a custom pin anywhere in Batangas.',
      image_url: 'assets/images/gallery-anilao-sunset.jpg',
      audio_type: 'synth',
      audio_url: 'underwater',
      contributor_name: 'BARAKO sample',
      created_at: '2026-11-01T00:00:00.000Z',
      moderation_status: 'sample',
      sample: true
    }
  ];

  /* Wikimedia Commons sources for the bundled photographs (from the original Barako Trails collection). */
  B.credits = [
    { title: 'Taal Volcano Lake', author: 'Michael Angelo Luna', license: 'CC BY-SA 4.0', url: 'https://commons.wikimedia.org/wiki/File:Taal_Volcano_Lake.jpg' },
    { title: 'Taal Lake Fisherman', author: 'micluna', license: 'CC BY-SA 4.0', url: 'https://commons.wikimedia.org/wiki/File:Taal_Lake_Fisherman.jpg' },
    { title: 'A view of Taal Volcano from Tanauan, Batangas', author: 'micluna', license: 'CC BY-SA 4.0', url: 'https://commons.wikimedia.org/wiki/File:A_view_of_Taal_Volcano_from_Tanauan,_Batangas.jpg' },
    { title: 'Beauty before the eruption (Taal Volcano crater)', author: 'LemuelSalibio', license: 'CC BY-SA 4.0', url: 'https://commons.wikimedia.org/wiki/File:Beauty_before_the_eruption_(Taal_Volcano_crater).jpg' },
    { title: 'Taal Volcano from air', author: 'Patrickroque01', license: 'CC BY-SA 4.0', url: 'https://commons.wikimedia.org/wiki/File:Taal_Volcano_from_air_(Batangas;_04-03-2024).jpg' },
    { title: 'Calayo Beach, Nasugbu, Batangas', author: 'Ten Thousand Strangers', license: 'CC BY 4.0', url: 'https://commons.wikimedia.org/wiki/File:Calayo_Beach,_Nasugbu,_Batangas.jpg' },
    { title: 'Ruins of Fortune Island, Nasugbu', author: 'Alienscream', license: 'CC BY-SA 4.0', url: 'https://commons.wikimedia.org/wiki/File:RuinsofFortuneIsland_Nasugbu_Batangas_Philippines.jpg' },
    { title: 'Marcela Agoncillo Ancestral House, Taal', author: 'Ralff Nestor Nacor', license: 'CC BY-SA 4.0', url: 'https://commons.wikimedia.org/wiki/File:Marcela_Agoncillo_Ancestral_House,_Taal,_Batangas,_May_2026.jpg' },
    { title: 'Ylagan-De La Rosa Ancestral House, Taal', author: 'Ralff Nestor Nacor', license: 'CC BY-SA 4.0', url: 'https://commons.wikimedia.org/wiki/File:Ylagan-De_La_Rosa_Ancestral_House,_Taal,_Batangas,_May_2026.jpg' },
    { title: 'Minor Basilica of Saint Martin of Tours (Taal Basilica)', author: 'ImaheNiNiño1989', license: 'CC BY-SA 4.0', url: 'https://commons.wikimedia.org/wiki/File:Minor_Basilica_of_Saint_Martin_of_Tours_or_Taal_Basilica_85M7772.jpg' },
    { title: 'Taal Basilica, Batangas', author: 'Ranieljosecastaneda', license: 'CC BY-SA 4.0', url: 'https://commons.wikimedia.org/wiki/File:TAAL_BASILICA_BATANGAS_-_Asia%27s_Largest_Catholic_Church.jpg' },
    { title: 'Sublian sa Mataasnakahoy', author: 'Tbalaba', license: 'CC BY-SA 4.0', url: 'https://commons.wikimedia.org/wiki/File:Sublian_sa_Mataasnakahoy.jpg' },
    { title: 'Mount Macolod', author: 'Lawrence Ruiz', license: 'CC BY-SA 4.0', url: 'https://commons.wikimedia.org/wiki/File:Mount_Macolod.jpg' },
    { title: 'Mount Macolod peak hidden by clouds', author: 'Ramon FVelasquez', license: 'CC BY-SA 3.0', url: 'https://commons.wikimedia.org/wiki/File:Mount_Macolod_peak_hidden_by_clouds.jpg' },
    { title: 'Boats of Anilao, Batangas', author: 'Aldrin J. Garces', license: 'CC BY-SA 3.0', url: 'https://commons.wikimedia.org/wiki/File:Boats_of_Anilao,_Batangas.jpg' },
    { title: 'Anilao, Batangas (sunset)', author: 'Heinrich Balbuena', license: 'CC BY 3.0', url: 'https://commons.wikimedia.org/wiki/File:Anilao,_Batanagas.JPG' },
    { title: 'Laiya Beach, San Juan, Batangas', author: 'Marvinsinag', license: 'CC BY 4.0', url: 'https://commons.wikimedia.org/wiki/File:Laiya_Beach_San_Juan_Batangas.jpg' },
    { title: 'Laiya Beach Resorts', author: 'Ten Thousand Strangers', license: 'CC BY 4.0', url: 'https://commons.wikimedia.org/wiki/File:Laiya_Beach_Resorts.jpg' },
    { title: 'Caleruega Church', author: 'Emman A. Foronda', license: 'CC BY-SA 4.0', url: 'https://commons.wikimedia.org/wiki/File:Caleruega_Church.jpg' },
    { title: 'Masasa Beach, Tingloy, Batangas', author: 'Joshmagtunao', license: 'CC BY-SA 4.0', url: 'https://commons.wikimedia.org/wiki/File:Masasa_Beach,_Tingloy_Batangas.jpg' },
    { title: 'Kapeng Barako', author: 'Ej Afable', license: 'CC BY-SA 4.0', url: 'https://commons.wikimedia.org/wiki/File:Kapeng_Barako.jpg' }
  ];
})(window.Barako);
