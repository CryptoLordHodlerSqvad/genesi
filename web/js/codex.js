'use strict';
// Testi didattici: schede di generatori ed entità della simulazione
const CODEX = {
  gens: {
    // Brodo primordiale
    'brodo-0': {
      info: 'I fulmini rompono i legami di metano, ammoniaca e acqua: i frammenti reattivi si ricombinano in acido cianidrico e formaldeide, precursori di amminoacidi e zuccheri.',
      fact: 'Nel 2008 il gruppo di Jeffrey Bada rianalizzò le provette originali di Miller, conservate per mezzo secolo: con strumenti moderni vi trovò oltre 20 amminoacidi, più di quanti Miller avesse mai identificato.',
    },
    'brodo-1': {
      info: 'Sui fondali l\'acqua filtra nella crosta, si scalda e risale carica di idrogeno, ferro e zolfo. Le differenze di acidità e temperatura tra camino e oceano sono una batteria naturale che spinge le reazioni.',
      fact: 'Il campo idrotermale Lost City, scoperto nel 2000 sulla dorsale medio-atlantica, ha camini di carbonato alti fino a 60 metri: è il modello moderno dei camini alcalini in cui potrebbe essere nata la vita.',
    },
    'brodo-2': {
      info: 'Nelle prime centinaia di milioni di anni la Terra fu bombardata da asteroidi e comete. Oltre a distruggere, gli impatti consegnarono acqua, carbonio e molecole organiche formate nello spazio.',
      fact: 'Il meteorite di Murchison, caduto in Australia nel 1969, contiene più di 70 amminoacidi diversi. Nel 2019 vi è stato trovato anche il ribosio, lo zucchero dell\'RNA.',
    },
    'brodo-3': {
      info: 'Ogni amminoacido ha un gruppo amminico e uno acido, e si lega agli altri in catene chiamate peptidi. Ripiegandosi, le catene diventano proteine che accelerano le reazioni: la vita ne usa 20 tipi principali.',
      fact: 'Gli amminoacidi esistono in due forme speculari, come le mani. La vita usa quasi solo quella sinistrorsa, e nel meteorite di Murchison c\'è un piccolo eccesso della stessa forma: forse un indizio dell\'origine di questa scelta.',
    },
    'brodo-4': {
      info: 'Gli acidi grassi hanno una testa che ama l\'acqua e una coda che la respinge: in acqua formano doppi strati che si chiudono in vescicole. Separare un dentro da un fuori è il primo passo verso la cellula.',
      fact: 'Nel laboratorio di Jack Szostak (Nobel 2009) vescicole di acidi grassi crescono inglobando nuovi lipidi e si dividono se agitate, senza enzimi: un ciclo cellulare puramente fisico.',
    },
    // Mondo a RNA
    'rna-0': {
      info: 'Le quattro basi dell\'RNA (A, U, G, C) sono le lettere di un messaggio, e il fosfato fa da ponte tra un nucleotide e il successivo. Ottenerli senza enzimi è uno dei grandi problemi dell\'origine della vita.',
      fact: 'Nel 2009 il gruppo di John Sutherland sintetizzò i nucleotidi C e U partendo da molecole semplici come cianammide e glicolaldeide, con una via chimica che nessuno aveva previsto.',
    },
    'rna-1': {
      info: 'Per portare informazione i nucleotidi devono unirsi in catene lunghe. In acqua le catene tendono a spezzarsi, ma superfici minerali e cicli di essiccamento aiutano a formarle e a proteggerle.',
      fact: 'Negli anni \'90 James Ferris mostrò che l\'argilla montmorillonite fa unire spontaneamente nucleotidi attivati in catene fino a circa 50 unità.',
    },
    'rna-2': {
      info: 'Un ribozima è un RNA che si ripiega in una forma tridimensionale capace di catalizzare reazioni, come un enzima. Dimostra che una sola molecola può essere insieme informazione e macchina.',
      fact: 'Thomas Cech e Sidney Altman scoprirono i ribozimi all\'inizio degli anni \'80 e per questo ricevettero il premio Nobel per la chimica nel 1989.',
    },
    'rna-3': {
      info: 'Una replicasi usa un filamento di RNA come stampo per copiarne un altro. Gli errori di copiatura creano varianti e quelle che si copiano più in fretta prendono il sopravvento: è l\'inizio della selezione naturale.',
      fact: 'Negli anni \'60 Sol Spiegelman fece evolvere in provetta l\'RNA del virus Qβ selezionandolo solo per la velocità: in 74 passaggi la molecola passò da circa 4.500 a 218 nucleotidi.',
    },
    'rna-4': {
      info: 'Quando una vescicola racchiude RNA che si replica, le molecole utili restano vicine a chi le produce. La protocellula diventa un\'unità su cui la selezione agisce come un tutto.',
      fact: 'Nel 2008 il gruppo di Szostak mostrò che membrane di acidi grassi semplici lasciano entrare i nucleotidi dall\'esterno ma trattengono le catene di RNA già formate.',
    },
    // DNA e LUCA
    'luca-0': {
      info: 'Il DNA usa il desossiribosio, più stabile del ribosio, e due filamenti complementari: se uno si danneggia, l\'altro fa da copia di riserva. Così i genomi poterono diventare molto più lunghi.',
      fact: 'La doppia elica fu pubblicata nel 1953 da James Watson e Francis Crick, grazie alla Foto 51 ottenuta ai raggi X da Rosalind Franklin e Raymond Gosling.',
    },
    'luca-1': {
      info: 'Il ribosoma legge l\'RNA messaggero tre basi alla volta e unisce gli amminoacidi corrispondenti in una proteina. La sua parte centrale è così conservata che si ritrova in ogni cellula vivente.',
      fact: 'Un ribosoma batterico aggiunge circa 15-20 amminoacidi al secondo. La sua struttura atomica valse il Nobel 2009 a Ramakrishnan, Steitz e Yonath e confermò che il centro catalitico è fatto di RNA.',
    },
    'luca-2': {
      info: 'Gli ioni idrogeno che attraversano la membrana fanno girare questa proteina come una turbina, e ogni giro produce ATP, la moneta energetica di tutte le cellule. LUCA l\'aveva già.',
      fact: 'Ogni giorno il corpo umano produce e ricicla una quantità di ATP pari circa al proprio peso. Peter Mitchell propose l\'idea del gradiente protonico nel 1961 e ricevette il Nobel nel 1978.',
    },
    'luca-3': {
      info: 'LUCA non fu la prima forma di vita, ma l\'ultimo antenato comune di batteri, archei ed eucarioti. Lo si ricostruisce confrontando i geni che tutti gli organismi viventi condividono.',
      fact: 'Nel 2016 il gruppo di William Martin individuò 355 famiglie di geni probabilmente presenti in LUCA: descrivono un organismo che viveva al caldo e senza ossigeno.',
    },
    'luca-4': {
      info: 'Attorno ai camini le prime popolazioni trovavano energia chimica continua, senza bisogno di luce. Quando ebbero membrane e metabolismo propri, le cellule poterono staccarsene e colonizzare l\'oceano.',
      fact: 'Filamenti di ematite trovati nella cintura di Nuvvuagittuq, in Canada, potrebbero essere microfossili di 3,77-4,28 miliardi di anni, ma la loro origine biologica è ancora discussa.',
    },
    // Regno dei procarioti
    'procarioti-0': {
      info: 'Gli archei sembrano batteri ma formano un dominio a sé, con membrane e geni diversi. Ci riguardano da vicino: gli eucarioti discendono probabilmente da un archeo che inglobò un batterio.',
      fact: 'Carl Woese li riconobbe nel 1977 confrontando l\'RNA dei ribosomi. Un archeo, Methanopyrus kandleri, cresce fino a 122 °C: è il record di temperatura per una forma di vita.',
    },
    'procarioti-1': {
      info: 'I batteri non hanno nucleo e tengono il DNA in un cromosoma circolare. Si dividono per scissione e si scambiano geni anche tra specie diverse, per questo si adattano in fretta.',
      fact: 'Dal 1988 l\'esperimento avviato da Richard Lenski fa evolvere 12 popolazioni di Escherichia coli: hanno superato le 80.000 generazioni, e in una è comparsa la capacità di nutrirsi di citrato in presenza di ossigeno.',
    },
    'procarioti-2': {
      info: 'Il flagello batterico è un vero motore rotante, alimentato dal flusso di ioni attraverso la membrana. Permette di nuotare verso il cibo e lontano dalle sostanze tossiche seguendo i gradienti chimici.',
      fact: 'In alcuni batteri marini il motore del flagello supera i 100.000 giri al minuto. Escherichia coli nuota circa 15 volte la propria lunghezza al secondo.',
    },
    'procarioti-3': {
      info: 'I cianobatteri furono i primi a spezzare l\'acqua con la luce, liberando ossigeno come scarto. Accumulato per centinaia di milioni di anni, quell\'ossigeno trasformò l\'atmosfera.',
      fact: 'Prochlorococcus, un cianobatterio scoperto solo nel 1988 dal gruppo di Sallie Chisholm, è l\'organismo fotosintetico più abbondante della Terra: circa 3 miliardi di miliardi di miliardi di cellule negli oceani.',
    },
    'procarioti-4': {
      info: 'Tappeti di microbi intrappolano sedimenti e fanno precipitare carbonati, strato su strato, formando cupole e colonne. Per oltre due miliardi di anni sono stati l\'ecosistema dominante delle coste.',
      fact: 'L\'ossigeno prodotto dai microbi fotosintetici fece arrugginire il ferro sciolto negli oceani, che si depositò nelle formazioni di ferro a bande: da lì si estrae oggi gran parte del minerale di ferro.',
    },
    // Cellule complesse
    'eucarioti-0': {
      info: 'I mitocondri erano batteri liberi, inglobati da una cellula ospite oltre 1,6 miliardi di anni fa, forse circa 2. Con la respirazione aerobica forniscono energia sufficiente per cellule e genomi molto più grandi.',
      fact: 'Il DNA mitocondriale si eredita quasi solo dalla madre: confrontandolo, nel 1987 Cann, Stoneking e Wilson risalirono a una "Eva mitocondriale" vissuta in Africa tra 140.000 e 200.000 anni fa.',
    },
    'eucarioti-1': {
      info: 'Una doppia membrana con pori separa il DNA dal resto della cellula. La lettura dei geni e la costruzione delle proteine avvengono in luoghi diversi, e l\'RNA può essere tagliato e corretto prima dell\'uso.',
      fact: 'Il DNA di una cellula umana, srotolato, è lungo circa 2 metri ma sta in un nucleo di circa 6 millesimi di millimetro, avvolto attorno a proteine chiamate istoni.',
    },
    'eucarioti-2': {
      info: 'Filamenti di actina e microtubuli formano binari e impalcature che si montano e si smontano di continuo. Permettono alla cellula di cambiare forma, inglobare prede e trasportare carichi al suo interno.',
      fact: 'La chinesina, una proteina motrice, cammina sui microtubuli a passi di 8 nanometri, circa 100 al secondo, trascinando vescicole molto più grandi di lei.',
    },
    'eucarioti-3': {
      info: 'Un eucariote inglobò un cianobatterio senza digerirlo: divenne il cloroplasto e nacquero le alghe, antenate di tutte le piante. Fu un evento rarissimo, forse avvenuto una sola volta.',
      fact: 'L\'ameba Paulinella chromatophora ha inglobato un cianobatterio in modo indipendente circa 100 milioni di anni fa: è un cloroplasto ancora in formazione, osservabile oggi.',
    },
    'eucarioti-4': {
      info: 'La meiosi rimescola i geni di due genitori e ogni figlio è diverso. Questa varietà accelera l\'adattamento, aiuta a eliminare le mutazioni dannose e a resistere ai parassiti.',
      fact: 'Il più antico organismo fossile a riproduzione sessuale è l\'alga rossa Bangiomorpha pubescens, trovata nell\'Artico canadese, vissuta circa 1,05 miliardi di anni fa.',
    },
    // Pluricellulari
    'pluricellulari-0': {
      info: 'Cellule che dopo la divisione restano attaccate formano una colonia più grande, difficile da inghiottire per i predatori unicellulari. È il primo passo verso un corpo pluricellulare.',
      fact: 'Nel 2019 il gruppo di Matthew Herron vide l\'alga unicellulare Chlamydomonas diventare pluricellulare in meno di 750 generazioni, in presenza di un predatore.',
    },
    'pluricellulari-1': {
      info: 'Nello stesso organismo alcune cellule si specializzano per muoversi, nutrirsi o riprodursi, pur conservando lo stesso DNA. Molte rinunciano a riprodursi a favore del gruppo.',
      fact: 'L\'alga Volvox carteri ha circa 2.000 cellule che nuotano e solo 16 cellule riproduttive: un modello vivente di come nasce la divisione del lavoro.',
    },
    'pluricellulari-2': {
      info: 'Le spugne non hanno organi né neuroni: cellule con un flagello pompano l\'acqua attraverso i pori e ne trattengono batteri e particelle. Sono tra i gruppi animali più antichi ancora vivi.',
      fact: 'Una spugna può filtrare ogni giorno migliaia di volte il proprio volume d\'acqua. Alcune spugne vitree dell\'Antartide potrebbero vivere più di 10.000 anni.',
    },
    'pluricellulari-3': {
      info: 'Dickinsonia era piatta, ovale e segmentata, senza bocca né intestino visibili. Probabilmente assorbiva il cibo dai tappeti microbici del fondale, spostandosi da un punto all\'altro.',
      fact: 'Prende il nome da Ben Dickinson, direttore delle miniere dell\'Australia Meridionale. La descrisse nel 1947 il geologo Reg Sprigg, che aveva scoperto i fossili sulle colline di Ediacara.',
    },
    'pluricellulari-4': {
      info: 'Organismi come Charnia avevano la forma di una foglia ancorata al fondo con un disco. Vivevano anche in acque profonde e buie, quindi non erano piante: forse assorbivano nutrienti dall\'acqua.',
      fact: 'Charnia fu scoperta nel 1956 da Tina Negus, una studentessa di 15 anni, nella foresta di Charnwood in Inghilterra. Non le credettero finché Roger Mason non trovò lo stesso fossile l\'anno dopo.',
    },
    // Esplosione cambriana
    'cambriano-0': {
      info: 'Scavando in cerca di cibo, i vermi portarono ossigeno nei sedimenti e distrussero i tappeti microbici. Cambiarono l\'ambiente per tutti: sono tra i primi animali ingegneri dell\'ecosistema.',
      fact: 'L\'inizio del Cambriano è definito proprio da una traccia di scavo, Treptichnus pedum, nella sezione di riferimento di Fortune Head, in Terranova.',
    },
    'cambriano-1': {
      info: 'Un occhio parte da cellule sensibili alla luce e si perfeziona in coppe, lenti e retine. Chi vede trova le prede e sfugge ai predatori: un vantaggio che accelerò la corsa agli armamenti.',
      fact: 'Nel 1994 Dan-Eric Nilsson e Susanne Pelger calcolarono che da una macchia sensibile alla luce si arriva a un occhio con lente in meno di 400.000 generazioni, un attimo in tempi geologici.',
    },
    'cambriano-2': {
      info: 'Molti animali impararono a depositare carbonato di calcio, fosfato o silice in gusci e scheletri. Proteggono dai predatori, sostengono il corpo e si fossilizzano facilmente.',
      fact: 'Cloudina, piccoli tubi calcarei di circa 550 milioni di anni fa, è tra i primi animali con scheletro. Alcuni suoi gusci hanno fori praticati da predatori.',
    },
    'cambriano-3': {
      info: 'Artropodi marini con il corpo diviso in tre lobi e un esoscheletro rigido, rinnovato a ogni muta durante la crescita. Vissero circa 270 milioni di anni, dal Cambriano fino all\'estinzione di fine Permiano.',
      fact: 'Se ne conoscono oltre 20.000 specie. Isotelus rex, uno dei più grandi, superava i 70 centimetri, e molti trilobiti sapevano arrotolarsi a palla come i porcellini di terra.',
    },
    'cambriano-4': {
      info: 'Anomalocaris nuotava ondulando lembi laterali e afferrava le prede con due appendici spinose davanti alla bocca. Era un parente antico degli artropodi, non un artropode moderno.',
      fact: 'I suoi resti furono scambiati per animali diversi: le appendici per gamberi, la bocca circolare per una medusa. Solo nel 1985 Harry Whittington e Derek Briggs ricostruirono l\'animale intero.',
    },
    // Età dei pesci
    'pesci-0': {
      info: 'I primi vertebrati non avevano mascelle e succhiavano il cibo con una bocca a ventosa o a fessura. Molti erano protetti da placche ossee: è la prima comparsa dell\'osso.',
      fact: 'Degli agnati sopravvivono solo lamprede e missine. Una missina disturbata produce in pochi minuti abbastanza muco da riempire un secchio, e in meno di un secondo può soffocare le branchie di chi la attacca.',
    },
    'pesci-1': {
      info: 'Le mascelle derivano dagli archi ossei che sostenevano le branchie. Permettono di mordere e frantumare: si aprirono nuove diete e i vertebrati con mascelle divennero dominanti.',
      fact: 'Una traccia della loro origine è dentro di te: martello e incudine, due ossicini dell\'orecchio medio, derivano da ossa della mascella dei nostri antenati.',
    },
    'pesci-2': {
      info: 'Pesci con testa e torace coperti da piastre ossee articolate. Dominarono i mari del Devoniano e scomparvero alla sua fine. Per molti studiosi però non sono un gruppo naturale: da pesci simili a loro discendono tutti i vertebrati con mascelle.',
      fact: 'Materpiscis, un placoderma australiano di 380 milioni di anni fa descritto nel 2008, conserva un embrione ancora unito da un cordone ombelicale: la più antica gravidanza nota.',
    },
    'pesci-3': {
      info: 'Le piante vascolari hanno tubi interni, xilema e floema, che portano acqua e zuccheri, e la lignina che le irrigidisce. Poterono crescere in altezza e trasformarono suoli, clima e atmosfera.',
      fact: 'Cooksonia, alta pochi centimetri e senza foglie, visse circa 430 milioni di anni fa. Entro la fine del Devoniano Archaeopteris formava foreste di alberi alti oltre 20 metri.',
    },
    'pesci-4': {
      info: 'Tiktaalik viveva in acque basse: con pinne robuste si sollevava sul fondale e con il collo mobile cacciava come un coccodrillo. È una forma di transizione tra pesci e tetrapodi.',
      fact: 'Neil Shubin lo cercò per anni sull\'isola di Ellesmere, scegliendo rocce dell\'età giusta per trovare una forma di transizione. Il nome significa "grande pesce d\'acqua dolce" in lingua inuktitut.',
    },
    // Conquista della terraferma
    'terra-0': {
      info: 'I primi tetrapodi tornavano all\'acqua per deporre uova senza guscio, e le larve respiravano con le branchie. Polmoni, pelle umida e zampe permisero ai primi vertebrati di sfruttare la terraferma.',
      fact: 'Acanthostega, uno dei primi tetrapodi (circa 365 milioni di anni fa), aveva otto dita sugli arti anteriori: le cinque dita che abbiamo noi si fissarono solo più tardi.',
    },
    'terra-1': {
      info: 'Licopodi giganti come Lepidodendron ed equiseti arborei formavano foreste paludose. Assorbendo enormi quantità di CO₂ e liberando ossigeno, contribuirono a raffreddare il clima.',
      fact: 'Lepidodendron aveva pochissimo legno: il tronco era sostenuto soprattutto dalla corteccia, coperta di cicatrici a rombo che la fanno somigliare alla pelle di un rettile.',
    },
    'terra-2': {
      info: 'Con più ossigeno nell\'aria, le trachee degli insetti potevano rifornire corpi più grandi. Senza vertebrati volanti in competizione, gli insetti dominarono il cielo per circa 100 milioni di anni.',
      fact: 'Nel Carbonifero l\'ossigeno arrivò forse al 30-35% dell\'aria, contro il 21% di oggi. Arthropleura, un millepiedi lungo fino a 2,6 metri, è il più grande artropode terrestre mai esistito.',
    },
    'terra-3': {
      info: 'Nell\'uovo amniotico alcune membrane proteggono l\'embrione, conservano l\'acqua e raccolgono i rifiuti. Rettili, uccelli e mammiferi non ebbero più bisogno dell\'acqua per riprodursi.',
      fact: 'Hylonomus, un piccolo rettile di circa 312 milioni di anni fa trovato dentro tronchi fossili a Joggins, in Nuova Scozia, è uno dei più antichi amnioti conosciuti.',
    },
    'terra-4': {
      info: 'I sinapsidi hanno una sola apertura nel cranio dietro l\'occhio. Svilupparono denti di forme diverse e un metabolismo più attivo: sono la linea evolutiva che porta ai mammiferi.',
      fact: 'Dimetrodon non era un dinosauro: visse decine di milioni di anni prima dei primi dinosauri ed è più vicino a noi che al T. rex. La vela forse serviva a regolare la temperatura o a farsi notare.',
    },
    // Era dei dinosauri
    'dinosauri-0': {
      info: 'Quadrupedi erbivori con collo e coda lunghissimi: il collo permetteva di brucare un\'area enorme senza spostare il corpo. Le vertebre piene di cavità d\'aria li rendevano più leggeri di quanto sembrino.',
      fact: 'Un piccolo di sauropode usciva da un uovo di 15-20 centimetri e pesava pochi chili. In qualche decennio poteva aumentare il proprio peso di circa 10.000 volte.',
    },
    'dinosauri-1': {
      info: 'Dinosauri bipedi con ossa cave e piedi a tre dita principali. Comprendono quasi tutti i dinosauri carnivori e, attraverso i maniraptori, gli antenati degli uccelli.',
      fact: 'Il vero Velociraptor era grande come un tacchino e coperto di piume. Sue, il T. rex esposto a Chicago, è lungo 12,3 metri; il morso dei T. rex è stimato in oltre 35.000 newton.',
    },
    'dinosauri-2': {
      info: 'Discesi dai sinapsidi, avevano pelo, latte per i piccoli e un udito fine. Restare piccoli e attivi di notte permise loro di convivere con i dinosauri per oltre 140 milioni di anni.',
      fact: 'Repenomamus, un mammifero cinese di circa 125 milioni di anni fa, è stato trovato con i resti di un piccolo dinosauro nello stomaco: non tutti i mammiferi erano prede.',
    },
    'dinosauri-3': {
      info: 'Le angiosperme chiudono i semi in un ovario che diventa frutto e usano animali per spostare polline e semi. Crescono e si riproducono in fretta: oggi sono circa il 90% delle specie di piante terrestri.',
      fact: 'Archaefructus, trovato in Cina, è uno dei fiori fossili più antichi, con circa 125 milioni di anni. Darwin definì la rapida diffusione delle piante con fiori un "abominevole mistero".',
    },
    'dinosauri-4': {
      info: 'Gli uccelli sono teropodi sopravvissuti all\'estinzione di 66 milioni di anni fa. Piume, ossa cave, sacchi aerei e uno sterno a carena permettono un volo battuto potente.',
      fact: 'Oggi esistono circa 11.000 specie di uccelli, quasi il doppio dei mammiferi. Il colibrì ape di Cuba pesa circa 2 grammi: è il dinosauro vivente più piccolo.',
    },
    // Età dei mammiferi
    'mammiferi-0': {
      info: 'I primati nacquero sugli alberi: mani e piedi prensili con unghie, occhi frontali per valutare le distanze, cervello grande. Molti vedono tre colori, utile per trovare frutti maturi e foglie giovani.',
      fact: 'Purgatorius, un piccolo mammifero arboricolo vissuto circa 66 milioni di anni fa, subito dopo la scomparsa dei dinosauri, è considerato uno dei primi parenti dei primati.',
    },
    'mammiferi-1': {
      info: 'Tornando al mare, i cetacei persero le zampe posteriori e le narici migrarono in cima alla testa diventando lo sfiatatoio. I loro parenti viventi più stretti sono gli ippopotami.',
      fact: 'La balenottera azzurra, lunga fino a circa 30 metri e pesante fino a 150-190 tonnellate, è probabilmente il più grande animale mai esistito, più di qualunque dinosauro.',
    },
    'mammiferi-2': {
      info: 'Con il clima più secco le praterie si estesero e gli erbivori si adattarono: denti a corona alta contro l\'erba abrasiva, zampe lunghe per la corsa, stomaci che fermentano la cellulosa.',
      fact: 'La storia del cavallo va da Eohippus, grande come una volpe 55 milioni di anni fa, al cavallo moderno con un solo dito per zampa. Negli anni 1870 Othniel Marsh la usò come prova dell\'evoluzione.',
    },
    'mammiferi-3': {
      info: 'La proboscide è naso e labbro superiore fusi, mossa da decine di migliaia di fasci muscolari, forse fino a 150.000: serve a respirare, bere, annusare e afferrare. I proboscidati raggiunsero tutti i continenti tranne Australia e Antartide.',
      fact: 'Gli ultimi mammut lanosi vissero sull\'isola di Wrangel, in Siberia, fino a circa 4.000 anni fa, quando in Egitto le piramidi di Giza erano già state costruite.',
    },
    'mammiferi-4': {
      info: 'Gli ominidi comprendono oranghi, gorilla, scimpanzé, bonobo e noi. Grandi cervelli, infanzia lunga e vita sociale complessa preparano il terreno all\'uso degli strumenti.',
      fact: 'Scimpanzé ed esseri umani condividono circa il 98-99% del DNA. Lucy, un Australopithecus afarensis di 3,2 milioni di anni fa trovato in Etiopia nel 1974, camminava già su due gambe.',
    },
    // Il genere Homo
    'ominini-0': {
      info: 'Colpendo una pietra con un\'altra si ottengono schegge taglienti per macellare carcasse e lavorare il legno. Lo strumento diventa un\'estensione del corpo e la selezione premia mani e cervelli più abili.',
      fact: 'I più antichi strumenti noti, trovati a Lomekwi in Kenya, hanno 3,3 milioni di anni, più del genere Homo. Le amigdale acheuleane furono prodotte per oltre un milione e mezzo di anni.',
    },
    'ominini-1': {
      info: 'Il fuoco tiene lontani i predatori, scalda nelle notti fredde e allunga il giorno, creando tempo per stare insieme. Cuocere rende il cibo più digeribile e uccide i parassiti.',
      fact: 'A Gesher Benot Ya\'aqov, in Israele, focolari di circa 780.000 anni fa mostrano che gli ominini accendevano fuochi sempre negli stessi punti e vi cuocevano anche il pesce.',
    },
    'ominini-2': {
      info: 'Il linguaggio permette di parlare di cose assenti, del passato e del futuro, di insegnare e pianificare in gruppo. Da qui le idee iniziano a evolversi più in fretta dei geni.',
      fact: 'Il gene FOXP2, che nei Neanderthal aveva la stessa forma del nostro, è coinvolto nel controllo dei movimenti fini necessari a parlare. Oggi nel mondo si parlano circa 7.000 lingue.',
    },
    'ominini-3': {
      info: 'Dipingere animali, mani e segni sulle pareti rivela il pensiero simbolico: rappresentare il mondo e trasmettere significati. Probabilmente l\'arte univa i gruppi e ne conservava la memoria.',
      fact: 'La più antica pittura figurativa datata, una scena con un maiale selvatico e figure umane in una grotta di Sulawesi, in Indonesia, ha almeno 51.200 anni. Quelle di Chauvet ne hanno circa 36.000.',
    },
    'ominini-4': {
      info: 'Partito dall\'Africa, Homo sapiens raggiunse Asia, Australia, Europa e infine le Americhe. Lungo la strada incontrò altri umani, come Neanderthal e Denisova, e si incrociò con loro.',
      fact: 'L\'Australia fu raggiunta almeno 50.000 anni fa attraversando tratti di mare aperto. Impronte umane a White Sands, nel New Mexico, hanno tra 21.000 e 23.000 anni.',
    },
    // Civiltà
    'civilta-0': {
      info: 'Coltivare piante e allevare animali produce molto più cibo per ettaro della caccia. Le popolazioni crebbero, divennero sedentarie e nacquero eccedenze da conservare e scambiare.',
      fact: 'Il mais discende dal teosinte, una pianta messicana con spighe di 5-12 chicchi duri: migliaia di anni di selezione degli agricoltori l\'hanno trasformato in pannocchie con centinaia di chicchi.',
    },
    'civilta-1': {
      info: 'In Mesopotamia nacque per contare beni e tributi; la scrittura permise di conservare leggi, storie e conoscenze oltre la vita di chi le possedeva. Fu inventata in modo indipendente almeno tre o quattro volte.',
      fact: 'La scrittura cuneiforme compare a Uruk, in Mesopotamia, circa 5.200 anni fa, su tavolette d\'argilla. Fu decifrata nell\'Ottocento anche grazie all\'iscrizione trilingue di Behistun.',
    },
    'civilta-2': {
      info: 'Osservare, formulare ipotesi e metterle alla prova con esperimenti ripetibili: il metodo corregge i propri errori e accumula conoscenza affidabile. È lo stesso metodo che ha ricostruito la storia della vita.',
      fact: 'Darwin pubblicò L\'origine delle specie nel 1859: alla vendita ai librai, due giorni prima dell\'uscita, le richieste superarono le 1.250 copie stampate. Alfred Russel Wallace era arrivato alla stessa idea per conto suo.',
    },
    'civilta-3': {
      info: 'Macchine a vapore alimentate a carbone sostituirono la forza di muscoli, acqua e vento. Produzione e popolazione crebbero rapidamente, ma cominciò anche l\'aumento della CO₂ nell\'atmosfera.',
      fact: 'Con il condensatore separato (1769) la macchina di James Watt consumava molto meno carbone di quella di Newcomen. Dal 1750 la CO₂ nell\'aria è passata da circa 280 a oltre 420 parti per milione.',
    },
    'civilta-4': {
      info: 'Transistor e computer elaborano informazione a velocità mai viste e Internet collega miliardi di persone. È una nuova forma di eredità culturale, che si copia e si diffonde quasi senza costi.',
      fact: 'Il primo transistor, costruito ai Bell Labs nel 1947, era grande come un pollice. Il chip di uno smartphone moderno ne contiene oltre 10 miliardi.',
    },
    // Futuro prossimo (scenario ipotetico)
    'futuro-0': {
      info: 'Sistemi che imparano dai dati aiutano già a progettare farmaci e materiali. Nel gioco accelerano la scienza; quanto e quando lo faranno davvero è ipotetico.',
      fact: 'AlphaFold di DeepMind ha predetto la struttura di oltre 200 milioni di proteine. Per questo Demis Hassabis e John Jumper hanno ricevuto metà del Nobel per la chimica 2024.',
    },
    'futuro-1': {
      info: 'Unire nuclei di idrogeno in elio libera enormi quantità di energia senza emettere CO₂. Serve un plasma a oltre 100 milioni di gradi, confinato da campi magnetici o compresso da laser.',
      fact: 'Il Sole fonde circa 600 milioni di tonnellate di idrogeno al secondo. Un grammo di combustibile deuterio-trizio libera l\'energia di circa 8 tonnellate di petrolio.',
    },
    'futuro-2': {
      info: 'Una base lunare servirebbe da laboratorio e da trampolino verso lo spazio profondo. L\'idea, ancora ipotetica, è ricavare dal ghiaccio dei poli acqua da bere, ossigeno e carburante.',
      fact: 'Nei crateri polari in ombra perenne la temperatura scende sotto i -230 °C. Nel 2009 la sonda LCROSS colpì il cratere Cabeus e confermò la presenza di ghiaccio d\'acqua.',
    },
    'futuro-3': {
      info: 'Marte ha giorni di 24 ore e 39 minuti e ghiaccio nel sottosuolo, ma un\'aria sottilissima e radiazioni intense. Una colonia autosufficiente è per ora un progetto ipotetico.',
      fact: 'Lo strumento MOXIE, a bordo del rover Perseverance, ha estratto ossigeno dall\'atmosfera marziana: in tutto 122 grammi tra il 2021 e il 2023.',
    },
    'futuro-4': {
      info: 'Oltre Marte ci sono risorse enormi: metalli negli asteroidi, ghiaccio e oceani nascosti sotto la crosta di lune come Europa ed Encelado. Insediamenti stabili laggiù restano ipotetici.',
      fact: 'Titano è l\'unico luogo oltre la Terra con laghi in superficie, ma di metano ed etano liquidi. La NASA vi invierà Dragonfly, un drone a rotori, con lancio previsto nel 2028.',
    },
    // Futuro remoto (scenario speculativo)
    'remoto-0': {
      info: 'Idea speculativa proposta da Freeman Dyson nel 1960: non una sfera rigida, ma miliardi di collettori in orbita che catturano gran parte della luce di una stella.',
      fact: 'Il Sole emette circa 3,8×10²⁶ watt, circa 20.000 miliardi di volte la potenza usata oggi da tutta l\'umanità. La Terra ne intercetta meno di una parte su un miliardo.',
    },
    'remoto-1': {
      info: 'Ipotesi: un\'astronave abbastanza grande da ospitare famiglie per secoli, in cui chi arriva discende da chi è partito. Servirebbero ecosistemi chiusi capaci di riciclare tutto.',
      fact: 'Proxima Centauri, la stella più vicina, dista 4,24 anni luce. Alla velocità della sonda Voyager 1, circa 17 km al secondo, servirebbero oltre 70.000 anni per arrivarci.',
    },
    'remoto-2': {
      info: 'Terraformare significa trasformare un pianeta perché abbia aria, temperatura e acqua adatte alla vita terrestre. Richiederebbe secoli o millenni ed è puramente speculativo.',
      fact: 'Nel 1961 Carl Sagan propose di seminare alghe nell\'atmosfera di Venere per ridurre la CO₂. Oggi sappiamo che non basterebbe: al suolo la pressione è 92 volte quella terrestre.',
    },
    'remoto-3': {
      info: 'Concetto teorico: una sonda che, raggiunto un nuovo sistema, usa le materie prime locali per costruire copie di sé e ripartire. La crescita esponenziale basterebbe per esplorare una galassia.',
      fact: 'John von Neumann studiò gli automi autoreplicanti negli anni \'40. Sonde simili potrebbero visitare la Via Lattea in pochi milioni di anni: allora perché non ne vediamo? È il paradosso di Fermi.',
    },
    'remoto-4': {
      info: 'Una civiltà di tipo III userebbe l\'energia di un\'intera galassia, abitando miliardi di sistemi stellari. Non ne conosciamo nessuna: è lo scenario più speculativo del gioco.',
      fact: 'La Via Lattea ha un diametro di circa 100.000 anni luce e contiene tra 100 e 400 miliardi di stelle. Anche alla velocità della luce, attraversarla richiede 100.000 anni.',
    },
  },

  traits: {
    valence: { label: 'Legami', desc: 'Quanti legami covalenti forma di solito l\'atomo: 4 il carbonio, 3 l\'azoto, 2 l\'ossigeno, 1 l\'idrogeno. Il fosforo nei fosfati di DNA, RNA e ATP ne forma 5. Nel gioco i legami servono a costruire catene.' },
    mass: { label: 'Massa atomica', desc: 'La massa media di un atomo dell\'elemento in unità di massa atomica (u), cioè circa quanti protoni e neutroni contiene il suo nucleo. Valori standard IUPAC.' },
    bonded: { label: 'Stato', desc: 'Un atomo libero vaga nel brodo; un fulmine può legarlo ad altri in una catena, il primo passo verso molecole più complesse.' },
    diam: { label: 'Diametro', desc: 'Il diametro medio del corpo celeste. La Terra misura circa 12.742 km; Giove è circa 11 volte più largo, il Sole circa 109 volte.' },
    dist: { label: 'Distanza dal Sole', desc: 'La distanza media dal Sole in unità astronomiche (UA): 1 UA è la distanza media Terra-Sole, circa 149,6 milioni di km. Per le lune vale quella del loro pianeta. Nel gioco le orbite non sono in scala.' },
    colony: { label: 'Colonizzazione', desc: 'Nel gioco ogni nave che arriva su un mondo libero porta avanti la colonia: servono più arrivi per completarla. Scenario ipotetico.' },
    speed: { label: 'Velocità', desc: 'Quanto in fretta si muove l\'organismo. Arrivare prima al cibo o sfuggire ai predatori è un vantaggio, ma nel gioco il costo energetico cresce con il quadrato della velocità. I più veloci hanno flagelli, zampe o code più lunghi.' },
    size: { label: 'Taglia', desc: 'La dimensione del corpo. Un organismo grande consuma più energia e deve accumularne di più per riprodursi, ma i predatori possono mangiare solo prede non troppo più grandi di loro.' },
    sense: { label: 'Percezione', desc: 'Il raggio entro cui l\'organismo avverte cibo e predatori, come la vista, l\'olfatto o la chemiotassi delle cellule. Sensi più acuti trovano più cibo, ma mantenerli costa energia. Si vedono: occhi, antenne e orecchie più grandi, nelle cellule peli e stigmi.' },
    hue: { label: 'Colore', desc: 'Il colore del corpo, che cambia con piccole mutazioni casuali. Prima del Cambriano è un tratto neutro e mostra la deriva genetica. Poi arrivano predatori che cacciano con la vista: una preda del colore del fondale sotto di lei si scorge solo da più vicino.' },
    lum: { label: 'Tono', desc: 'Quanto è chiaro o scuro il corpo, cioè quanto pigmento produce, come la melanina. Cambia con piccole mutazioni casuali. Dal Cambriano conta insieme al colore: una preda del tono del fondale sotto di lei si scorge solo da più vicino.' },
    diet: { label: 'Dieta', desc: 'Erbivoro o predatore. Un predatore ricava molta energia da ogni preda ma dipende dalla loro abbondanza. Dal Cambriano agli ominini la dieta può cambiare per mutazione.' },
    cells: { label: 'Cellule', desc: 'Quante cellule formano la colonia. Nelle colonie come Volvox le cellule restano unite e si dividono i compiti, e le colonie più grandi nuotano più veloci. Nel gioco ogni cellula in più spinge un po\' meno della precedente e consuma energia.' },
    legs: { label: 'Paia di zampe', desc: 'Negli artropodi ogni segmento può portare un paio di appendici articolate, e i geni Hox decidono quali diventano zampe, antenne o branchie. Nel gioco più zampe camminano più veloci sul fondale, con guadagni sempre minori, ma ognuna consuma energia.' },
    species: { label: 'Specie', desc: 'Nel gioco una specie è una discendenza: quando il genoma di un discendente si allontana abbastanza da quello del fondatore, ne nasce una nuova. È una semplificazione: in natura conta soprattutto se le popolazioni possono ancora incrociarsi.' },
    energy: { label: 'Energia', desc: 'Le riserve dell\'organismo: si guadagnano mangiando e si spendono per vivere e muoversi. Superata una soglia nasce un figlio e l\'energia si dimezza; a zero l\'organismo muore.' },
    age: { label: 'Età', desc: 'Il tempo trascorso dalla nascita. Anche con cibo abbondante quasi ogni organismo invecchia e muore, lasciando spazio a nuove varianti: nel gioco vive al massimo tra 140 e 200 secondi.' },
    gen: { label: 'Generazione', desc: 'Quante nascite separano l\'organismo dai fondatori. Ogni generazione porta piccole mutazioni, e la selezione naturale lavora accumulandole su migliaia di generazioni.' },
  },

  entities: {
    atom: {
      C: { name: 'Carbonio', desc: 'Forma quattro legami e costruisce catene e anelli stabili: è lo scheletro di tutte le molecole della vita. Nel corpo umano è circa il 18% della massa.' },
      H: { name: 'Idrogeno', desc: 'L\'elemento più semplice e abbondante dell\'universo, nato nel Big Bang. È l\'atomo più numeroso nelle molecole della vita: circa 6 atomi del tuo corpo su 10.' },
      O: { name: 'Ossigeno', desc: 'Con l\'idrogeno forma l\'acqua, il solvente della vita. Nell\'Adeano non c\'era ossigeno libero nell\'aria: era tutto legato nell\'acqua, nelle rocce e nella CO₂.' },
      N: { name: 'Azoto', desc: 'È in ogni amminoacido e in ogni base di DNA e RNA. Forma il 78% dell\'aria, ma come N₂ è quasi inerte: solo alcuni microbi sanno renderlo utilizzabile.' },
      P: { name: 'Fosforo', desc: 'Unisce i nucleotidi nello scheletro di RNA e DNA ed è il cuore dell\'ATP. Nel gioco compare dal Mondo a RNA. Era raro nell\'acqua primordiale: forse arrivò con i meteoriti, nel minerale schreibersite.' },
    },
    chain: {
      brodo: { name: 'Molecola organica', desc: 'Pochi atomi uniti da legami covalenti, come in un amminoacido o in uno zucchero semplice. Nel gioco nasce da un fulmine e dopo un po\' si degrada: nel brodo le molecole si formano e si spezzano di continuo.' },
      rna: { name: 'Filamento di RNA', desc: 'Una catena di nucleotidi che porta informazione. Nel gioco i filamenti di almeno 5 unità catturano atomi liberi e si copiano: ogni copia è una nuova generazione, una prima forma di eredità.' },
    },
    organism: {
      proto: { name: 'Cellula primordiale', desc: 'Una delle prime cellule, simile a LUCA: membrana, DNA e ribosomi, ma nessun nucleo. Si nutre delle molecole disciolte nell\'acqua e si divide quando ha accumulato abbastanza energia.' },
      batterio: { name: 'Batterio', desc: 'Cellula procariote a bastoncello con un flagello per nuotare. Si moltiplica per scissione: ogni figlio eredita il genoma del genitore, a volte con una piccola mutazione casuale.' },
      eucariote: { name: 'Cellula eucariote', desc: 'Molto più grande di un batterio, con nucleo e mitocondri al suo interno. Può inglobare prede intere e, con il sesso, rimescolare i geni: apre la strada ai corpi pluricellulari.' },
      colonia: { name: 'Colonia pluricellulare', desc: 'Un gruppo di cellule che restano unite e si dividono i compiti, come nell\'alga Volvox o nelle prime spugne. Nasce un individuo nuovo, fatto di tante cellule.' },
      artropode: {
        name: 'Artropode cambriano',
        desc: 'Corpo segmentato, esoscheletro e zampe articolate, come i trilobiti che setacciavano il fondale. Si nutre di detriti, plancton e tappeti microbici.',
        pred: { name: 'Predatore cambriano', desc: 'Come Anomalocaris, caccia altri animali invece di filtrare il cibo. Nel gioco può mangiare solo prede non molto più grandi di lui, e le prede che lo avvertono fuggono.' },
      },
      pesce: {
        name: 'Pesce',
        desc: 'Vertebrato con scheletro interno, pinne e branchie che estraggono ossigeno dall\'acqua. Nuota ondulando il corpo e si nutre di plancton e piccoli organismi.',
        pred: { name: 'Pesce predatore', desc: 'Grazie alle mascelle caccia altri pesci, come facevano Dunkleosteus e i primi squali. È più grande della media: nel gioco la taglia decide chi può mangiare chi.' },
      },
      tetrapode: {
        name: 'Tetrapode',
        desc: 'Vertebrato a quattro zampe delle paludi carbonifere. Nel gioco si nutre di vegetazione, ma i primi tetrapodi mangiavano soprattutto pesci e insetti: i veri erbivori comparvero alla fine del Carbonifero.',
        pred: { name: 'Tetrapode predatore', desc: 'Come i grandi anfibi temnospondili, caccia pesci e altri tetrapodi. Ogni preda vale molta energia, ma inseguirla costa: un predatore che non caccia muore di fame.' },
      },
      dino: {
        name: 'Dinosauro erbivoro',
        desc: 'Gli erbivori con il collo lungo ricordano i sauropodi. Mangiano felci, conifere e cicadee: a fine Cretaceo l\'erba esisteva già, ma divenne comune solo dopo la fine dei dinosauri.',
        pred: { name: 'Teropode', desc: 'Dinosauro carnivoro bipede come Allosaurus o T. rex, più grande delle prede comuni. Nel gioco i predatori sono pochi rispetto agli erbivori, come accade negli ecosistemi reali.' },
      },
      mammifero: {
        name: 'Mammifero',
        desc: 'Animale a sangue caldo con pelo, che allatta i piccoli. Il metabolismo veloce richiede molto cibo: gli erbivori di prateria pascolano per gran parte del giorno.',
        pred: { name: 'Carnivoro', desc: 'Felini, canidi e altri carnivori cacciano gli erbivori. In ogni passaggio della catena alimentare resta circa il 10% dell\'energia, per questo i predatori sono molto meno numerosi delle prede.' },
      },
      ominide: {
        name: 'Ominide',
        desc: 'Bipede con mani libere, cervello grande e vita di gruppo. Raccoglie frutti, radici e semi e condivide il cibo con gli altri membri del gruppo.',
        pred: { name: 'Cacciatore', desc: 'Gruppi di Homo che cacciano con lance e strategie comuni. La carne fornisce grassi e proteine a un cervello che consuma circa il 20% dell\'energia del corpo.' },
      },
    },
    food: {
      cellule: { name: 'Nutrienti', desc: 'Molecole organiche e minerali disciolti che le cellule assorbono attraverso la membrana. Toccando l\'acqua ne aggiungi una nuvola, e anche gli organismi morti tornano nutrienti.' },
      mare: { name: 'Plancton', desc: 'Organismi minuscoli che fluttuano nell\'acqua, come alghe unicellulari e larve. Il fitoplancton produce circa metà dell\'ossigeno terrestre ed è la base delle catene alimentari marine.' },
      terra: { name: 'Vegetazione', desc: 'Foglie e piante che trasformano la luce in zuccheri. Quasi tutti gli erbivori riescono a digerire la cellulosa solo grazie ai microbi che vivono nel loro intestino.' },
      ominide: { name: 'Frutti e selvaggina', desc: 'Bacche, radici, semi e carne: la dieta dei cacciatori-raccoglitori era varia. Secondo molti studiosi un cibo più ricco, soprattutto se cotto, sostenne la crescita del cervello umano.' },
    },
    settlement: {
      villaggio: { name: 'Villaggio', desc: 'Da poche decine a qualche centinaio di persone che coltivano i campi attorno. Çatalhöyük, in Anatolia, circa 9.000 anni fa contava forse da alcune centinaia a qualche migliaio di abitanti.' },
      citta: { name: 'Città', desc: 'Migliaia di persone con mestieri diversi: artigiani, mercanti, scribi, sacerdoti. Uruk, in Mesopotamia, contava forse tra 25.000 e 50.000 abitanti circa 5.000 anni fa.' },
      metropoli: { name: 'Metropoli', desc: 'Milioni di persone collegate da strade, reti elettriche e dati. Secondo l\'ONU dal 2007 più della metà dell\'umanità vive in aree urbane; nelle città vere e proprie ne vive circa il 45%.' },
    },
    body: {
      Sole: { name: 'Sole', desc: 'Una stella nana gialla di 4,6 miliardi di anni che contiene il 99,8% della massa del sistema solare. La sua luce arriva sulla Terra in circa 8 minuti e 20 secondi.' },
      Terra: { name: 'Terra', desc: 'L\'unico pianeta noto con la vita e con acqua liquida stabile in superficie. Nel gioco è la base di partenza di tutte le missioni.' },
      Luna: { name: 'Luna', desc: 'Nata probabilmente da un impatto tra la giovane Terra e Theia, un pianeta grande come Marte. Dista circa 384.000 km: la luce la raggiunge in poco più di un secondo.' },
      Marte: { name: 'Marte', desc: 'Pianeta roccioso con metà del diametro terrestre e un\'aria di CO₂ oltre cento volte più rarefatta della nostra. Miliardi di anni fa aveva fiumi e laghi, i cui sedimenti oggi studiano i rover.' },
      Cerere: { name: 'Cerere', desc: 'Il corpo più grande della fascia degli asteroidi, con 940 km di diametro, classificato pianeta nano. La sonda Dawn vi ha trovato sali e probabili sacche di acqua salata sotto la superficie.' },
      Giove: { name: 'Giove', desc: 'Il pianeta più grande: conterrebbe oltre 1.300 Terre. La sua gravità devia comete e asteroidi, e tra le sue decine di lune c\'è Europa, con un oceano sotto il ghiaccio.' },
      Titano: { name: 'Titano', desc: 'La luna più grande di Saturno, con un\'atmosfera di azoto più densa di quella terrestre. Vi piove metano liquido; la sonda Huygens vi è atterrata nel 2005.' },
      stella: { name: 'Stella', desc: 'Una delle centinaia di miliardi di stelle della Via Lattea. Molte hanno pianeti: se ne conoscono già oltre 6.000 attorno ad altre stelle.' },
      stellaColonizzata: { name: 'Stella colonizzata', desc: 'Scenario ipotetico: un sistema raggiunto dalle tue sonde. Nel gioco ogni nuovo arrivo aggiunge collettori attorno alla stella, verso uno sciame di Dyson completo.' },
    },
    ship: {
      sistema: { name: 'Astronave', desc: 'Nella realtà va tra i pianeti su orbite di trasferimento; nel gioco parte dai mondi già colonizzati. Di solito l\'80-90% della massa di un razzo al decollo è propellente.' },
      galassia: { name: 'Sonda interstellare', desc: 'Scenario ipotetico: una sonda che attraversa anni luce in decenni o secoli. Il progetto Breakthrough Starshot, oggi sospeso, ha studiato minuscole vele spinte da laser fino al 20% della velocità della luce.' },
    },
  },
};
