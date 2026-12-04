'use strict';
// Contenuti di gioco: ere, generatori, adattamenti, estinzioni, mutazioni.
// up.type: era = ×k a tutti i generatori dell'era; gen = ×k al generatore `gen` dell'era;
//          global = ×k a tutta la produzione; tap = ×k al tocco; sim = +k capacità simulazione;
//          comet = ×k valore comete; offline = +k efficienza offline
const ERAS = [
  {
    id: 'brodo', name: 'Brodo primordiale', sub: 'Eone Adeano', start: -4.4e9, end: -4.33e9,
    style: 'molecole', colors: ['#1a0906', '#3d150b', '#ff7a45'], tap: 'Fulmine',
    intro: 'La Terra ha appena 150 milioni di anni. Oceani bollenti, vulcani, fulmini e raggi UV. Nell\'acqua e nell\'aria ci sono molecole semplici: acqua, anidride carbonica, azoto e forse un po\' di metano, ammoniaca e idrogeno. Tocca il mare per scatenare fulmini e unire gli atomi.',
    fact: 'Nel 1953 Stanley Miller e Harold Urey riprodussero in laboratorio un\'atmosfera primordiale con scariche elettriche: in pochi giorni comparvero amminoacidi, i mattoni delle proteine. Oggi si pensa che anche le sorgenti idrotermali sui fondali, ricche di energia chimica e minerali catalizzatori, abbiano avuto un ruolo chiave.',
    gens: [
      ['⚡', 'Scarica elettrica', 'I fulmini spezzano e ricombinano le molecole.'],
      ['🌋', 'Sorgente idrotermale', 'Acqua calda e minerali: un reattore chimico naturale.'],
      ['☄️', 'Pioggia di meteoriti', 'Le comete portano acqua e composti organici.'],
      ['🧪', 'Amminoacidi', 'Glicina, alanina... i mattoni delle proteine.'],
      ['🫧', 'Gocce lipidiche', 'Gli acidi grassi si chiudono spontaneamente in bolle.'],
    ],
    ups: [
      { name: 'Argille catalitiche', desc: 'La montmorillonite accelera le reazioni. Era ×3', type: 'era', k: 3, at: 2.2 },
      { name: 'Raggi UV', desc: 'Più energia da ogni fulmine. Tocco +50%', type: 'tap', k: 5, at: 2.8 },
      { name: 'Pozze di marea', desc: 'Cicli di evaporazione e concentrazione. Produzione ×2', type: 'global', k: 2, at: 4.3 },
    ],
  },
  {
    id: 'rna', name: 'Mondo a RNA', sub: 'Adeano, ~4,33 miliardi di anni fa', start: -4.33e9, end: -4.25e9,
    style: 'molecole', colors: ['#100a24', '#2a1650', '#c58bff'], tap: 'Nucleotidi',
    intro: 'Alcune molecole imparano a copiare se stesse. L\'RNA conserva informazione e insieme catalizza reazioni: è sia il libro sia lo scrittore. Le catene che si copiano meglio diventano più numerose: è la prima selezione naturale.',
    fact: 'L\'idea di un "mondo a RNA", nata negli anni \'60 e battezzata così da Gilbert nel 1986, fu rafforzata dalla scoperta dei ribozimi, molecole di RNA capaci di catalizzare reazioni. Il ribosoma, la macchina che costruisce le proteine in tutte le cellule, ha ancora un cuore di RNA: è un fossile vivente di quell\'epoca. Secondo modelli recenti le condizioni migliori per l\'RNA si ebbero circa 4,33 miliardi di anni fa.',
    gens: [
      ['🧬', 'Nucleotidi', 'Zucchero, fosfato e base azotata: le lettere della vita.'],
      ['🔗', 'Polimeri di RNA', 'Catene di nucleotidi su superfici minerali.'],
      ['✂️', 'Ribozimi', 'RNA che taglia e unisce altro RNA.'],
      ['♻️', 'Replicasi', 'Un RNA capace di copiare altri RNA.'],
      ['🫧', 'Protocellule', 'Una membrana racchiude i replicatori.'],
    ],
    ups: [
      { name: 'Ciclo di Krebs inverso', desc: 'Forse il primo metabolismo autocatalitico. Era ×3', type: 'era', k: 3, at: 2.2 },
      { name: 'Errori di copiatura', desc: 'Le mutazioni creano varietà. Simulazione +40', type: 'sim', k: 40, at: 3 },
      { name: 'Codice genetico', desc: 'Triplette di RNA codificano amminoacidi. Produzione ×2', type: 'global', k: 2, at: 4.3 },
    ],
  },
  {
    id: 'luca', name: 'DNA e LUCA', sub: 'Adeano, ~4,2 miliardi di anni fa', start: -4.25e9, end: -4.0e9,
    style: 'cellule', plan: 'proto', colors: ['#061a16', '#0f3a31', '#4fe3c1'], tap: 'Nutrienti',
    intro: 'Il DNA, a doppio filamento, è molto più stabile dell\'RNA e diventa l\'archivio della vita. Nasce LUCA, l\'ultimo antenato comune universale: ogni essere vivente di oggi, dal batterio alla balena, discende da lui. Ora hai cellule che si nutrono, si dividono e mutano.',
    fact: 'Uno studio del 2024 (Moody, Donoghue e colleghi, Università di Bristol) colloca LUCA circa 4,2 miliardi di anni fa, molto prima di quanto si pensasse. Secondo lo studio LUCA aveva già un genoma che codificava circa 2.600 proteine e un sistema immunitario primitivo (CRISPR), e ricavava energia dall\'idrogeno, forse presso sorgenti idrotermali o vicino alla superficie dell\'oceano.',
    gens: [
      ['🧬', 'Doppia elica', 'Il DNA protegge l\'informazione genetica.'],
      ['⚙️', 'Ribosomi', 'Fabbriche di proteine dentro la cellula.'],
      ['🔋', 'ATP sintasi', 'Una turbina molecolare che produce energia.'],
      ['🦠', 'LUCA', 'L\'antenato comune di tutto ciò che vive.'],
      ['🌊', 'Colonie idrotermali', 'Popolazioni di cellule attorno ai camini.'],
    ],
    ups: [
      { name: 'Gradiente protonico', desc: 'L\'energia dei camini alcalini. Era ×3', type: 'era', k: 3, at: 2.2 },
      { name: 'CRISPR primitivo', desc: 'Difesa contro i virus. Simulazione +40', type: 'sim', k: 40, at: 3 },
      { name: 'Riparazione del DNA', desc: 'Meno errori fatali. Produzione ×2', type: 'global', k: 2, at: 4.3 },
    ],
  },
  {
    id: 'procarioti', name: 'Regno dei procarioti', sub: 'Eone Archeano', start: -4.0e9, end: -2.4e9,
    style: 'cellule', plan: 'batterio', colors: ['#141a06', '#33400f', '#c8e34f'], tap: 'Nutrienti',
    intro: 'Per quasi due miliardi di anni la Terra appartiene ai microbi. Batteri e archei si separano. I cianobatteri inventano la fotosintesi che libera ossigeno e costruiscono le stromatoliti, scogliere di microbi.',
    fact: 'Le stromatoliti più antiche certe, trovate nel Pilbara in Australia, hanno circa 3,48 miliardi di anni. Le stromatoliti vive esistono ancora: a Shark Bay, in Australia, crescono al massimo di circa mezzo millimetro all\'anno. I cianobatteri hanno cambiato per sempre la chimica del pianeta.',
    gens: [
      ['🦠', 'Archei', 'Molti amano l\'estremo: calore, sale, acidità.'],
      ['🧫', 'Batteri', 'I più veloci si dividono in 10-20 minuti.'],
      ['🪢', 'Flagelli', 'Motori rotanti per nuotare verso il cibo.'],
      ['🌿', 'Cianobatteri', 'Fotosintesi: luce + CO₂ + H₂O = zuccheri + O₂.'],
      ['🪨', 'Stromatoliti', 'Scogliere costruite da tappeti microbici.'],
    ],
    ups: [
      { name: 'Trasferimento genico', desc: 'I batteri si scambiano geni. Era ×3', type: 'era', k: 3, at: 2.2 },
      { name: 'Chemiotassi', desc: 'Le cellule fiutano il cibo. Tocco +50%', type: 'tap', k: 5, at: 2.8 },
      { name: 'Fotosistema II', desc: 'Scomporre l\'acqua con la luce. Produzione ×2', type: 'global', k: 2, at: 4.3 },
    ],
  },
  {
    id: 'eucarioti', name: 'Cellule complesse', sub: 'Eone Proterozoico', start: -2.4e9, end: -7.2e8,
    style: 'cellule', plan: 'eucariote', colors: ['#1f0c12', '#4a1a2a', '#ff7a9c'], tap: 'Nutrienti',
    intro: 'Un archeo ingloba un batterio, ma invece di digerirlo ci convive. È l\'endosimbiosi: nascono i mitocondri, le centrali energetiche. Arrivano il nucleo, lo scheletro cellulare e infine il sesso, che rimescola i geni.',
    fact: 'La teoria endosimbiotica, sostenuta da Lynn Margulis negli anni \'60 e a lungo derisa, è oggi accettata: mitocondri e cloroplasti hanno un proprio DNA circolare, simile a quello batterico, e si dividono da soli. I fossili di eucarioti più antichi hanno circa 1,6-1,8 miliardi di anni; la prima prova fossile di riproduzione sessuale circa 1 miliardo.',
    gens: [
      ['🔴', 'Mitocondri', 'Batteri addomesticati che bruciano ossigeno.'],
      ['🟣', 'Nucleo', 'Una cassaforte per il DNA.'],
      ['🕸️', 'Citoscheletro', 'Impalcature che danno forma e movimento.'],
      ['🟢', 'Cloroplasti', 'Cianobatteri inglobati: nascono le alghe.'],
      ['💞', 'Riproduzione sessuale', 'Due genitori, infinite combinazioni.'],
    ],
    ups: [
      { name: 'Fagocitosi', desc: 'Inglobare prede intere. Era ×3', type: 'era', k: 3, at: 2.2 },
      { name: 'Meiosi', desc: 'Ricombinazione genetica. Simulazione +40', type: 'sim', k: 40, at: 3 },
      { name: 'Respirazione aerobica', desc: 'Circa 15 volte più energia della fermentazione. Produzione ×2', type: 'global', k: 2, at: 4.3 },
    ],
  },
  {
    id: 'pluricellulari', name: 'Pluricellulari', sub: 'Criogeniano-Ediacarano', start: -7.2e8, end: -5.39e8,
    style: 'creature', plan: 'colonia', colors: ['#0a1420', '#1d3246', '#cfe6ff'], tap: 'Nutrienti',
    intro: 'Dopo la Terra a palla di neve si diffondono organismi pluricellulari sempre più complessi, con cellule che si dividono i compiti. Nel mare compaiono le strane creature di Ediacara: dischi, fronde e trapunte morbide, senza bocca né occhi.',
    fact: 'Il biota di Ediacara (circa 575-539 milioni di anni fa) comprende organismi come Dickinsonia, che poteva superare il metro: tracce di colesterolo nei fossili indicano che era probabilmente un animale. Molte di queste forme non hanno discendenti noti, come esperimenti evolutivi abbandonati.',
    gens: [
      ['🫧', 'Colonie', 'Cellule identiche che restano unite.'],
      ['🧩', 'Differenziazione', 'Cellule diverse per compiti diversi.'],
      ['🧽', 'Spugne', 'Tra i più antichi animali, filtratori.'],
      ['🪸', 'Dickinsonia', 'Una trapunta vivente sul fondale.'],
      ['🌱', 'Fronde di Ediacara', 'Forme a felce ancorate al fondo.'],
    ],
    ups: [
      { name: 'Collagene', desc: 'La colla che tiene insieme i tessuti. Era ×3', type: 'era', k: 3, at: 2.2 },
      { name: 'Geni Hox', desc: 'Il manuale per costruire un corpo. Simulazione +40', type: 'sim', k: 40, at: 3 },
      { name: 'Ossigenazione dei mari', desc: 'Più ossigeno, corpi più grandi. Produzione ×2', type: 'global', k: 2, at: 4.3 },
    ],
  },
  {
    id: 'cambriano', name: 'Esplosione cambriana', sub: 'Cambriano-Ordoviciano', start: -5.39e8, end: -4.44e8,
    style: 'creature', plan: 'artropode', colors: ['#05192a', '#0b3d5c', '#3fd0ff'], tap: 'Plancton',
    intro: 'In circa 20 milioni di anni compaiono quasi tutti i grandi gruppi animali. Arrivano occhi, gusci, zampe articolate e predatori. Da ora nella simulazione alcuni organismi possono diventare carnivori: è la corsa agli armamenti evolutiva.',
    fact: 'I fossili delle argilliti di Burgess (Canada) e di Chengjiang (Cina) conservano anche le parti molli. Anomalocaris, lungo circa 40 centimetri, era uno dei superpredatori. Una teoria lega l\'esplosione all\'invenzione dell\'occhio: vedere ed essere visti cambiò tutte le regole.',
    gens: [
      ['🐛', 'Vermi scavatori', 'Rimescolano i fondali: la bioturbazione si diffonde.'],
      ['👁️', 'Occhi', 'Vedere le prede e i predatori.'],
      ['🐚', 'Gusci', 'Corazze di carbonato di calcio.'],
      ['🪳', 'Trilobiti', 'Artropodi corazzati di enorme successo.'],
      ['🦐', 'Anomalocaris', 'Uno dei primi superpredatori.'],
    ],
    ups: [
      { name: 'Biomineralizzazione', desc: 'Scheletri e denti. Era ×3', type: 'era', k: 3, at: 2.2 },
      { name: 'Corsa agli armamenti', desc: 'Predatori e prede coevolvono. Tocco +50%', type: 'tap', k: 5, at: 2.8 },
      { name: 'Notocorda', desc: 'Pikaia, antico parente dei vertebrati. Produzione ×2', type: 'global', k: 2, at: 4.3 },
    ],
  },
  {
    id: 'pesci', name: 'Età dei pesci', sub: 'Siluriano-Devoniano', start: -4.44e8, end: -3.59e8,
    style: 'creature', plan: 'pesce', colors: ['#070a2b', '#141d63', '#8c9bff'], tap: 'Plancton',
    intro: 'I vertebrati conquistano i mari: prima pesci senza mascelle, poi con mascelle e corazze. Sulla terra le prime piante e i primi artropodi preparano il terreno. Un pesce dalle pinne carnose si spinge verso la riva...',
    fact: 'Tiktaalik (circa 375 milioni di anni fa), scoperto nel 2004 nell\'Artico canadese, è un "pesce con il collo": aveva branchie e probabilmente polmoni, e pinne con le ossa di un braccio. Dunkleosteus, un placoderma corazzato lungo circa 4 metri, aveva forse il morso più potente tra i pesci.',
    gens: [
      ['🐟', 'Agnati', 'Pesci senza mascelle, come le lamprede.'],
      ['🦈', 'Mascelle', 'Gli archi branchiali diventano un\'arma.'],
      ['🛡️', 'Placodermi', 'Pesci corazzati, come Dunkleosteus.'],
      ['🌿', 'Piante vascolari', 'Cooksonia e le prime foreste.'],
      ['🦎', 'Tiktaalik', 'Pinne che diventano zampe.'],
    ],
    ups: [
      { name: 'Vescica natatoria', desc: 'Galleggiare senza sforzo. Era ×3', type: 'era', k: 3, at: 2.2 },
      { name: 'Linea laterale', desc: 'Sentire le vibrazioni dell\'acqua. Simulazione +40', type: 'sim', k: 40, at: 3 },
      { name: 'Polmoni', desc: 'Respirare aria nelle acque povere di ossigeno. Produzione ×2', type: 'global', k: 2, at: 4.3 },
    ],
  },
  {
    id: 'terra', name: 'Conquista della terraferma', sub: 'Carbonifero-Permiano', start: -3.59e8, end: -2.52e8,
    style: 'creature', plan: 'tetrapode', colors: ['#0c1a07', '#24420f', '#9be34f'], tap: 'Foglie',
    intro: 'Foreste di licopodi e felci giganti coprono i continenti. Con l\'ossigeno forse al 30-35% gli insetti diventano enormi: libellule con 70 cm di apertura alare. Gli anfibi lasciano l\'acqua e l\'uovo amniotico permette ai rettili di conquistare l\'entroterra.',
    fact: 'Il carbone che ha alimentato la rivoluzione industriale viene in gran parte dalle foreste del Carbonifero, sepolte, secondo un\'ipotesi discussa, prima che i funghi imparassero a digerire la lignina. Meganeura, una libellula gigante, aveva un\'apertura alare di circa 70 cm. Alla fine del periodo i continenti si fondono nella Pangea.',
    gens: [
      ['🐸', 'Anfibi', 'Una vita a metà tra acqua e terra.'],
      ['🌳', 'Foreste di felci', 'Licopodi alti 30 metri.'],
      ['🦗', 'Insetti giganti', 'Meganeura e i millepiedi da 2 metri.'],
      ['🥚', 'Uovo amniotico', 'Un acquario portatile per l\'embrione.'],
      ['🦎', 'Sinapsidi', 'Dimetrodon e gli antenati dei mammiferi.'],
    ],
    ups: [
      { name: 'Ali', desc: 'Gli insetti sono i primi a volare. Era ×3', type: 'era', k: 3, at: 2.2 },
      { name: 'Semi', desc: 'Le piante non hanno più bisogno d\'acqua per riprodursi. Tocco +50%', type: 'tap', k: 5, at: 2.8 },
      { name: 'Pangea', desc: 'Un unico supercontinente. Produzione ×2', type: 'global', k: 2, at: 4.3 },
    ],
  },
  {
    id: 'dinosauri', name: 'Era dei dinosauri', sub: 'Mesozoico', start: -2.52e8, end: -6.6e7,
    style: 'creature', plan: 'dino', colors: ['#1d1406', '#4a3312', '#ffb347'], tap: 'Felci',
    intro: 'Dalle ceneri della più grande estinzione nascono i dinosauri, che domineranno le terre emerse per oltre 130 milioni di anni. Nella loro ombra corrono i primi mammiferi, nei cieli volano pterosauri e i primi uccelli, e la Terra si riempie di fiori.',
    fact: 'Gli uccelli sono dinosauri: discendono dai teropodi, lo stesso gruppo del T. rex. Archaeopteryx (150 milioni di anni fa) aveva piume, denti e una coda ossea. Il titanosauro Patagotitan pesava circa 60 tonnellate. Le piante con fiori comparvero circa 130 milioni di anni fa e coevolsero con gli insetti impollinatori.',
    gens: [
      ['🦕', 'Sauropodi', 'Colli lunghi, alcuni oltre 60 tonnellate.'],
      ['🦖', 'Teropodi', 'Predatori bipedi, dal Velociraptor al T. rex.'],
      ['🐭', 'Primi mammiferi', 'Piccoli, notturni, a sangue caldo.'],
      ['🌸', 'Piante con fiori', 'Fiori e frutti: un patto con gli animali.'],
      ['🪶', 'Uccelli', 'Dinosauri piumati che prendono il volo.'],
    ],
    ups: [
      { name: 'Sacchi aerei', desc: 'Respirazione efficientissima. Era ×3', type: 'era', k: 3, at: 2.2 },
      { name: 'Piume', desc: 'Isolamento termico, poi volo. Simulazione +40', type: 'sim', k: 40, at: 3 },
      { name: 'Impollinatori', desc: 'Api e fiori coevolvono. Produzione ×2', type: 'global', k: 2, at: 4.3 },
    ],
  },
  {
    id: 'mammiferi', name: 'Età dei mammiferi', sub: 'Paleogene-Neogene', start: -6.6e7, end: -2.6e6,
    style: 'creature', plan: 'mammifero', colors: ['#14120a', '#3a3418', '#e3c84f'], tap: 'Erba',
    intro: 'Spariti i dinosauri non aviani, i mammiferi occupano ogni nicchia: balene, pipistrelli, cavalli, elefanti. Le praterie si espandono e nelle foreste africane un gruppo di primati scende dagli alberi.',
    fact: 'Le balene discendono da mammiferi terrestri simili a lupi: Pakicetus (50 milioni di anni fa) camminava sulla riva. In 10 milioni di anni i suoi discendenti divennero completamente marini. L\'erba, diffusa nel Miocene, cambiò l\'evoluzione: denti più alti nei cavalli, zampe da corsa, savane.',
    gens: [
      ['🐒', 'Primati', 'Mani prensili e visione a colori.'],
      ['🐋', 'Cetacei', 'Mammiferi tornati al mare.'],
      ['🐎', 'Erbivori di prateria', 'Cavalli, antilopi, mandrie.'],
      ['🐘', 'Proboscidati', 'Mastodonti e mammut.'],
      ['🦍', 'Ominidi', 'Le grandi scimmie antropomorfe.'],
    ],
    ups: [
      { name: 'Placenta', desc: 'Gravidanze lunghe e cervelli grandi. Era ×3', type: 'era', k: 3, at: 2.2 },
      { name: 'Praterie', desc: 'L\'erba copre i continenti. Tocco +50%', type: 'tap', k: 5, at: 2.8 },
      { name: 'Bipedismo', desc: 'Mani libere per usare strumenti. Produzione ×2', type: 'global', k: 2, at: 4.3 },
    ],
  },
  {
    id: 'ominini', name: 'Il genere Homo', sub: 'Pleistocene', start: -2.6e6, end: -12000,
    style: 'creature', plan: 'ominide', colors: ['#1a0f08', '#43230f', '#ff8a3d'], tap: 'Selvaggina',
    intro: 'Fuoco, linguaggio, arte. Homo habilis scheggia le pietre, Homo erectus esce dall\'Africa, Neanderthal sopravvive alle glaciazioni. Circa 300.000 anni fa compare Homo sapiens, che dipingerà le grotte e raggiungerà ogni continente.',
    fact: 'I più antichi fossili di Homo sapiens (Jebel Irhoud, Marocco) hanno circa 300.000 anni. Nel nostro DNA, se non hai origini africane recenti, c\'è circa il 2% di genoma di Neanderthal. Il controllo del fuoco, forse già 1 milione di anni fa, permise di cuocere il cibo e, secondo alcuni studiosi, liberò energia per il cervello.',
    gens: [
      ['🪨', 'Strumenti di pietra', 'Industria olduvaiana e amigdale.'],
      ['🔥', 'Fuoco', 'Calore, protezione e cibo cotto.'],
      ['🗣️', 'Linguaggio', 'Idee che passano da mente a mente.'],
      ['🎨', 'Arte rupestre', 'Lascaux, Chauvet, Altamira.'],
      ['🚶', 'Migrazioni', 'Sapiens colonizza il mondo.'],
    ],
    ups: [
      { name: 'Caccia cooperativa', desc: 'Il gruppo vale più del singolo. Era ×3', type: 'era', k: 3, at: 2.2 },
      { name: 'Ago d\'osso', desc: 'Vestiti cuciti contro il freddo. Simulazione +40', type: 'sim', k: 40, at: 3 },
      { name: 'Cultura cumulativa', desc: 'Ogni generazione parte da dove si è fermata la precedente. Produzione ×2', type: 'global', k: 2, at: 4.3 },
    ],
  },
  {
    id: 'civilta', name: 'Civiltà', sub: 'Olocene', start: -12000, end: 0,
    style: 'civilta', colors: ['#0a0f1c', '#1b2541', '#ffd36b'], tap: 'Idee',
    intro: 'Finisce l\'ultima glaciazione. Nella Mezzaluna Fertile si seminano i primi cereali: nascono villaggi, città, scrittura, imperi. Poi la scienza, la macchina a vapore, l\'elettricità e Internet. In 12.000 anni cambia tutto.',
    fact: 'L\'agricoltura nacque in modo indipendente in almeno 7 regioni del mondo. Göbekli Tepe, in Turchia, è un complesso monumentale, forse un luogo di culto, costruito a partire da circa 11.500 anni fa da cacciatori-raccoglitori, prima che l\'agricoltura si diffondesse. Dal 1800 a oggi la popolazione umana è passata da 1 a 8 miliardi.',
    gens: [
      ['🌾', 'Agricoltura', 'Grano, riso, mais: cibo per molti.'],
      ['📜', 'Scrittura', 'La memoria esce dal cervello.'],
      ['🔭', 'Metodo scientifico', 'Galileo, Newton, Darwin.'],
      ['🏭', 'Rivoluzione industriale', 'Vapore, carbone, ferrovie.'],
      ['💻', 'Era digitale', 'Computer, Internet, smartphone.'],
    ],
    ups: [
      { name: 'Città', desc: 'Specializzazione e commercio. Era ×3', type: 'era', k: 3, at: 2.2 },
      { name: 'Stampa a caratteri mobili', desc: 'Gutenberg moltiplica il sapere. Tocco +50%', type: 'tap', k: 5, at: 2.8 },
      { name: 'Elettricità', desc: 'Energia ovunque. Produzione ×2', type: 'global', k: 2, at: 4.3 },
    ],
  },
  {
    id: 'futuro', name: 'Futuro prossimo', sub: 'Antropocene (informale), scenario ipotetico', start: 0, end: 500,
    style: 'spazio', plan: 'sistema', colors: ['#03040c', '#0c1030', '#7af0ff'], tap: 'Lanci',
    intro: 'Da qui in poi la storia è da scrivere: lo scenario è plausibile ma ipotetico. Intelligenza artificiale, energia da fusione, medicina genetica. L\'umanità torna sulla Luna per restarci e mette piede su Marte. Tocca per lanciare razzi.',
    fact: 'Il progetto ITER in Francia punta a dimostrare che la fusione controllata può produrre molta più energia di quella usata per scaldare il plasma (circa 10 volte tanto); nel 2022 il laboratorio NIF negli USA ha ottenuto per la prima volta più energia dalla reazione di quanta ne avessero depositata i laser. Un viaggio verso Marte dura circa 7 mesi, con finestre di lancio ogni 26 mesi.',
    gens: [
      ['🤖', 'Intelligenza artificiale', 'Menti artificiali che accelerano la scienza.'],
      ['☀️', 'Fusione nucleare', 'L\'energia delle stelle sulla Terra.'],
      ['🌙', 'Base lunare', 'Ghiaccio ai poli, regolite e telescopi.'],
      ['🔴', 'Colonia su Marte', 'Cupole, serre e terraformazione lenta.'],
      ['🪐', 'Avamposti esterni', 'Titano, Europa, la fascia degli asteroidi.'],
    ],
    ups: [
      { name: 'Razzi riutilizzabili', desc: 'Il costo dell\'orbita crolla. Era ×3', type: 'era', k: 3, at: 2.2 },
      { name: 'Ascensore spaziale', desc: 'Lanci quasi gratuiti. Tocco +50%', type: 'tap', k: 5, at: 2.8 },
      { name: 'Ingegneria genetica', desc: 'Corpi adatti ad altri mondi. Produzione ×2', type: 'global', k: 2, at: 4.3 },
    ],
  },
  {
    id: 'remoto', name: 'Futuro remoto', sub: 'Scenario speculativo', start: 500, end: 1e6,
    style: 'spazio', plan: 'galassia', colors: ['#020208', '#120826', '#ff7af5'], tap: 'Sonde',
    intro: 'Scenario speculativo: la vita, nata forse in una pozza calda, si diffonde tra le stelle. Sciami di Dyson catturano l\'energia del Sole, sonde autoreplicanti esplorano la galassia e su nuovi mondi l\'evoluzione ricomincia.',
    fact: 'La scala di Kardashev (1964), nella versione rivista da Carl Sagan, classifica le civiltà per l\'energia che usano. Tipo I: quella di un pianeta, circa 10¹⁶ W; tipo II: quella di una stella, circa 10²⁶ W; tipo III: quella di una galassia. Oggi siamo intorno a 0,73. Sonde autoreplicanti a una frazione della velocità della luce potrebbero esplorare la Via Lattea in pochi milioni di anni.',
    gens: [
      ['🛰️', 'Sciame di Dyson', 'Miliardi di specchi attorno al Sole.'],
      ['🚀', 'Navi generazionali', 'Città che viaggiano per secoli.'],
      ['🌍', 'Terraformazione', 'Nuove biosfere su mondi alieni.'],
      ['🧠', 'Sonde di von Neumann', 'Macchine che si copiano di stella in stella.'],
      ['🌌', 'Civiltà galattica', 'Kardashev tipo III.'],
    ],
    ups: [
      { name: 'Vele laser', desc: 'Sonde spinte al 20% della velocità della luce. Era ×3', type: 'era', k: 3, at: 2.2 },
      { name: 'Panspermia guidata', desc: 'Seminare la vita su altri mondi. Simulazione +40', type: 'sim', k: 40, at: 3 },
      { name: 'Mente collettiva', desc: 'Miliardi di menti connesse. Produzione ×2', type: 'global', k: 2, at: 4.3 },
    ],
  },
];

// Estinzioni / crisi come dilemmi. `era`: si attiva premendo EVOLVI da quell'era (o a metà, se mid).
// ok: 2 = scelta scientificamente corretta, 1 = parziale, 0 = errata
const EVENTS = [
  {
    id: 'goe', icon: '🫧', era: 3, name: 'La Grande Ossidazione', date: '~2,4 miliardi di anni fa',
    text: 'I cianobatteri hanno portato per la prima volta ossigeno libero nell\'aria, un gas tossico per quasi tutti gli organismi anaerobi dell\'epoca. Il metano sparisce e il pianeta si raffredda. Come sopravvivono le tue cellule?',
    choices: [
      { t: 'Imparano a usare l\'ossigeno per produrre energia', ok: 2, e: 'Esatto! La respirazione aerobica trasforma un veleno in una fonte di energia enorme, e aprirà la strada agli eucarioti.' },
      { t: 'Si rifugiano nei sedimenti senza ossigeno', ok: 1, e: 'Funziona in parte: molti anaerobi sopravvivono ancora oggi in fanghi e intestini, ma restano confinati.' },
      { t: 'Producono più metano per scaldare il pianeta', ok: 0, e: 'Purtroppo l\'ossigeno distrugge il metano: secondo molti studiosi è proprio questo che innescò la glaciazione Huroniana.' },
    ],
  },
  {
    id: 'neve', icon: '❄️', era: 4, name: 'Terra a palla di neve', date: '720-635 milioni di anni fa',
    text: 'I ghiacci arrivano forse fino all\'equatore e gran parte degli oceani si copre di uno strato gelato. Come resiste la vita?',
    choices: [
      { t: 'Attorno ai vulcani e alle sorgenti calde sotto il ghiaccio', ok: 2, e: 'Corretto! Rifugi geotermici e acque libere permisero alla vita di resistere. Poi i vulcani accumularono CO₂ fino a sciogliere i ghiacci.' },
      { t: 'Diventando più grande per conservare il calore', ok: 0, e: 'I microbi producono troppo poco calore per scaldarsi: la taglia non aiuta. Servono rifugi ambientali.' },
      { t: 'Entrando in uno stato di quiescenza (spore)', ok: 1, e: 'Aiuta molti microbi a resistere, ma da sola non basta per milioni di anni.' },
    ],
  },
  {
    id: 'ordoviciano', icon: '🧊', era: 6, name: 'Estinzione dell\'Ordoviciano', date: '~445 milioni di anni fa',
    text: 'Una glaciazione improvvisa abbassa il livello del mare e fa sparire i mari bassi dove vive quasi tutta la fauna. Muore circa l\'85% delle specie. Qual è la strategia vincente?',
    choices: [
      { t: 'Specie generaliste, adatte a temperature diverse', ok: 2, e: 'Esatto: i generalisti tollerano i cambiamenti, mentre gli specialisti dei mari tropicali bassi furono decimati.' },
      { t: 'Specializzarsi ancora di più nel proprio habitat', ok: 0, e: 'L\'habitat stesso stava scomparendo: gli specialisti furono i più colpiti.' },
      { t: 'Migrare verso le acque profonde', ok: 1, e: 'Alcuni gruppi ci riuscirono, ma anche le acque profonde subirono un calo di ossigeno.' },
    ],
  },
  {
    id: 'devoniano', icon: '🌊', era: 7, name: 'Crisi del tardo Devoniano', date: '~372 milioni di anni fa',
    text: 'Secondo un\'ipotesi, le nuove foreste rilasciano nutrienti nei mari: le alghe esplodono e consumano l\'ossigeno. Le barriere coralline collassano. Cosa salva i tuoi vertebrati?',
    choices: [
      { t: 'Respirare aria con polmoni primitivi', ok: 2, e: 'Proprio così! I pesci con polmoni potevano sopravvivere in acque povere di ossigeno, e alcuni divennero tetrapodi.' },
      { t: 'Costruire corazze più spesse', ok: 0, e: 'I placodermi corazzati furono duramente colpiti da questa crisi e si estinsero alla fine del Devoniano: la corazza non aiuta a respirare.' },
      { t: 'Ridurre la taglia', ok: 1, e: 'Le specie piccole se la cavarono meglio, ma non era la chiave principale.' },
    ],
  },
  {
    id: 'permiano', icon: '🌋', era: 8, name: 'La Grande Moria (Permiano)', date: '~252 milioni di anni fa',
    text: 'Le eruzioni delle Trappole siberiane liberano enormi quantità di CO₂. Riscaldamento estremo, oceani acidi e poveri di ossigeno: muore oltre l\'80% delle specie marine. La peggiore estinzione della storia. Come sopravvivi?',
    choices: [
      { t: 'Animali piccoli, che scavano tane e mangiano piante dure', ok: 2, e: 'Esatto: Lystrosaurus, un sinapside erbivoro che scavava tane, sopravvisse e dominò il Triassico inferiore.' },
      { t: 'Animali grandi con grandi riserve di grasso', ok: 0, e: 'I grandi animali hanno bisogno di più cibo e ossigeno: furono tra i più colpiti.' },
      { t: 'Rifugiarsi nei poli più freschi', ok: 1, e: 'Le alte latitudini furono un rifugio parziale, ma da sole non bastarono.' },
    ],
  },
  {
    id: 'triassico', icon: '🌋', era: 9, mid: 0.27, name: 'Estinzione di fine Triassico', date: '~201 milioni di anni fa',
    text: 'La Pangea si spacca e l\'oceano Atlantico inizia ad aprirsi tra colate di lava. Molti grandi rettili rivali scompaiono. Perché i dinosauri sopravvivono e prosperano?',
    choices: [
      { t: 'Grazie a una respirazione efficiente con sacchi aerei', ok: 2, e: 'È un\'ipotesi: i sacchi aerei, che poi gli uccelli hanno ereditato, forse davano un vantaggio in un\'atmosfera povera di ossigeno.' },
      { t: 'Perché erano i più grandi', ok: 0, e: 'Nel Triassico i dinosauri non erano ancora dominanti, anche se alcuni sauropodomorfi superavano già le 7 tonnellate: i veri giganti arrivarono dopo.' },
      { t: 'Per pura fortuna', ok: 1, e: 'Anche il caso conta molto nelle estinzioni, ma la fisiologia aiutò.' },
    ],
  },
  {
    id: 'kpg', icon: '☄️', era: 9, name: 'L\'asteroide di Chicxulub', date: '66 milioni di anni fa',
    text: 'Un asteroide di 10 km colpisce lo Yucatán. Incendi globali, poi anni di buio e freddo: la fotosintesi si ferma. Scompare il 75% delle specie, compresi tutti i dinosauri non aviani. Chi eredita la Terra?',
    choices: [
      { t: 'Piccoli animali che mangiano semi e insetti e vivono in tane', ok: 2, e: 'Corretto! Piccoli mammiferi e uccelli granivori sopravvissero a un mondo senza piante fresche.' },
      { t: 'Grandi erbivori con molte riserve', ok: 0, e: 'Senza fotosintesi i grandi erbivori morirono di fame, e con loro i loro predatori.' },
      { t: 'Animali marini delle profondità', ok: 1, e: 'Alcuni sopravvissero, ma anche le catene alimentari marine collassarono (le ammoniti si estinsero).' },
    ],
  },
  {
    id: 'clima', icon: '🌡️', era: 12, name: 'Il bivio del clima', date: 'XXI secolo',
    text: 'La CO₂ ha superato le 420 ppm, un valore che non si vedeva da milioni di anni. Le temperature salgono. Come affronta la civiltà il suo primo test globale?',
    choices: [
      { t: 'Transizione verso energie pulite e cooperazione globale', ok: 2, e: 'Il percorso più solido secondo l\'IPCC: ridurre le emissioni, adattarsi e investire nella scienza.' },
      { t: 'Geoingegneria d\'emergenza senza ridurre le emissioni', ok: 1, e: 'Potrebbe guadagnare tempo, ma con grandi rischi e senza risolvere la causa.' },
      { t: 'Ignorare il problema', ok: 0, e: 'Una scelta che costerebbe cara: eventi estremi, migrazioni, perdita di biodiversità.' },
    ],
  },
];

// Carte mutazione (1 su 3 a ogni nuova era)
const MUTATIONS = [
  { id: 'replicazione', icon: '🧬', name: 'Replicazione rapida', desc: 'Produzione ×1,5', fx: { global: 1.5 } },
  { id: 'metabolismo', icon: '🔥', name: 'Metabolismo efficiente', desc: 'Tutti i costi -8%', fx: { cost: 0.92 } },
  { id: 'sensi', icon: '👁️', name: 'Sensi acuti', desc: 'Tocco ×1,5', fx: { tap: 1.5 } },
  { id: 'adattabilita', icon: '🌀', name: 'Adattabilità locale', desc: 'Generatori dell\'era attuale ×4', fx: { era: 4 } },
  { id: 'simbiosi', icon: '🤝', name: 'Simbiosi', desc: 'Bonus della simulazione +50%', fx: { simK: 1.5 } },
  { id: 'fortuna', icon: '☄️', name: 'Fortuna cosmica', desc: 'Comete ×2 e più frequenti', fx: { comet: 2 } },
  { id: 'memoria', icon: '💾', name: 'Memoria genetica', desc: 'Guadagno offline +20%', fx: { offline: 0.2 } },
  { id: 'radiazione', icon: '🌈', name: 'Radiazione adattativa', desc: 'Primo generatore di quest\'era ×8', fx: { first: 8 } },
  { id: 'cooperazione', icon: '🐜', name: 'Cooperazione', desc: 'Produzione +10% per ogni era raggiunta', fx: { coop: 0.1 } },
  { id: 'resilienza', icon: '🛡️', name: 'Resilienza', desc: 'Bonus delle estinzioni ×1,5', fx: { resil: 1.5 } },
  { id: 'mutageno', icon: '☢️', name: 'Mutazione accelerata', desc: 'La simulazione muta il doppio; produzione ×1,25', fx: { mut: 2, global: 1.25 } },
  { id: 'gigantismo', icon: '🦣', name: 'Gigantismo', desc: 'Organismi più grandi; produzione ×1,3', fx: { size: 1.3, global: 1.3 } },
  { id: 'ultimo', icon: '🏔️', name: 'Vertice della catena', desc: 'Ultimo generatore di quest\'era ×5', fx: { last: 5 } },
  { id: 'fecondita', icon: '🥚', name: 'Fecondità', desc: 'Il cibo nella simulazione si rigenera il 50% più in fretta; tocco ×1,25', fx: { food: 1.5, tap: 1.25 } },
];
