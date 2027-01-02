/**
 * Záhoráčtina, the dialect of Záhorie, made from the Slovak texts of the game while it runs.
 *
 * No text is stored twice: every word goes through the dictionary below, and a lower-case word that is not in it through a few sound rules, so
 * new texts and the changelog come out readable without anybody touching this file. Sources and how sure each group of words is: wiki/sources/zahorie-dialect.md. There is no official
 * spelling; the written `u` for hard `l` (byua, huava) follows those sources. A native speaker has not read it.
 */
const WORDS = `
nezmestíš=nevlezeš vedie=vede obchodov=obchodú dohorieva=dohorívá nenakreslil=nenakresliu vrtuľník=vrtulník výťahom=výtahem pípania=pípání tisíc=cisíc zaspať=zaspat rozcvičiť=rozcvičit behanie=behání detskom=dzeckém autíčku=autíčku ohovárať=pomuúvat zľave=slevje bývalý=byvauý spomínať=spomínat rande=rande roznášať=roznášat kreslo=kresuo lietadlo=letaduo letisku=letišči
primátov=primátú františka=františka karloveské=karloveské mlyny=muýny televízie=televizije michala=michaua archanjela=archanďela bratislava=bratysuava lamač=lamač saratov=saratov kaplnka=kapuička rozálie=rozálije malokarpatské=mauokarpatské mall=mall pavla=pavla rodiny=rodziny štúdiách=štúdijách krstiteľa=krstitela učiť=učit šimpanzom=šimpanzem predpovedať=predpovídat trénovať=trénovat pádlovanie=pádlování ovoniavať=očuchat poriadok=porádek dobojovať=dobojovat manželku=ženu centrom=centrem ochutnať=okoštovat nekonečnom=nekonečném
narodenia=narodzení márie=márije svätá=svatá mlyn=muýn marianka=marijánka ferdiša=ferdiša kaštieľsky=kaštélský šebastiána=šebastijána dvanástom=dvanáctém čítať=čítat ďakovné=dzjekovné tabuľky=tabulky nabrať=nabrat svätej=svatej lotrovi=lotrovi štiepať=ščípat chlebom=chuebem čerpacia=čerpací vytočiť=vytočit hrnčiarskom=hrnčírském maľovať=malovat priložiť=priuožit folklórnym=folklórním súborom=súborem hádzanárom=házenkárom klobásou=kuobású šlapať=šuapat sude=sudze uhádnuť=uhádnut najväčšej=najvječší hlávky=huávky kotla=kotua kráľa=krála petržalka=petržalka draždiak=draždiak draždiaku=draždiaku vyhliadka=vyhlídka vyhliadku=vyhlídku gotická=gotická miestny=místní kultúry=kultúry zrkadlový=zrcaduový závodisko=závodzišče hlavné=huavní bratislavský=bratislavský michalská=michalská katedrála=katedrála svätého=svatého čumil=čumil čumila=čumila slovenské=slovenské slovenský=slovenský slovak=slovak divadlo=divaduo prezidentský=prezidentský palác=palác slavín=slavín nábrežie=nábreží časti=čásci vyviezť=vyvézt vyprášiť=vyprášit prašiaku=prášáku najstaršom=najstarším opaľovať=opalovat slaninou=slaninú hlave=huavje vojakom=vojákom trdelník=trdelník cukrom=cukrem pokochať=pokochat výhľadom=výhledem nohami=nohama rozosmiať=rozesmít langoš=langoš cesnakom=česnekem šalát=šalát kaštieli=kaštélu
koľajach=kolejách sprievodca=pruvodčí čierneho=černého pasažiera=pasažéra nezoberie=nezebere tadiaľto=tadýma slobodu=svobodu vlaku=vuaku holým=holým nebom=nebem námestie=námjescí jakubov=jakubov kulturňák=kulturňák martina=martina hrišti=hrišti františkánsky=františkánský kláštor=kláštor pálffyovský=pálffyovský kaštieľ=kaštél najsvätejšej=najsvjatejší kultúrne=kulturní kaufland=kaufland malavia=malavia
odfotiť=odfotit ostať=ostat
studio=studio lampách=lampách zhasnúť=zhasnút zasvietiť=zasvícit svalovec=svalovec hlavu=huavu jesť=jest halušiek=halušek svaly=svaly porúbať=porúbat nepríde=nepríde vojnou=vojnú pútcom=púcem gélom=gélem ofinou=ofinú dlhé=duhé drdola=drdola dohola=dohoua blond=blond šedivá=šedzivá drogérie=drogérije vytočil=vytočiu pozeranie=dzívání prstov=prstú bolt=bolt
vyzerať=vypadat vlastná=vuastná bradou=bradú hviezda=hvjezda sadnúť=sednút ostrihať=ostríhat kľud=klid vlasy=vuasy posedieť=posedzet najedený=najedzený mlada=muada dupľa=dupla chutilo=chuciuo dupľu=duplu radosť=radost lyžica=lžica tanier=talér obedov=objedú zlatko=zuatko vedela=vjedzeua prídeš=prídeš zjesť=zjest
segedínsky=segedínský knedľou=knedlú šúľance=šúlance rybie=rybí zemiakovou=zemákovú kašou=kašú kakaom=kakaem buchtičky=buchtičky krémom=krémem kuracie=kurací vajcom=vajcem zemiakmi=zemákama guľky=knedle kôprová=koprová čučoriedkami=borúfkama jabĺk=jabuk slová=suova diktáte=diktáce slov=suov kobyla=kobyua ypsilon=ypsilon
dávať=dávat bocian=čáp sťahovavý=sťahovavý učiteľka=učitelka zmienka=zmínka hovoril=povídau zvonenia=zvonjení lavicu=uavicu vypadol=vypadeu lavice=uavice žiakov=žákú ospravedlniť=omuuvit meškanie=meškání neodišli=neodešli ťahák=ťahák rodičovské=rodzičovské nedeľná=nedzelná kľačí=klečí odsedené=odsedzené nedeľný=nedzelný
kostolník=kostelník zazerať=zazerat svedomie=svjedomí zapla=zapua mladý=muadý zapáliť=zapálit sviečku=svíčku položiť=pouožit tichu=cichu sviečka=svíčka spomenul=zpomenuu spomenula=zpomenuua golier=límec vyváľam=vyválám činiteľa=činitela uhlie=uhlí konárov=konárú postaviť=postavit snehuliaka=snehuláka narobiť=narobit
snehuliak=snehulák rovnejšie=rovnejší guľu=kuľu
dievčatami=dzífčatama pomýlil=popletu budem=budem
pentia=pentija kolieskové=kolečkové salto=salto sliepky=slepice strechou=strechú nelieta=nelítá starosti=starosci letí=lecí kopnutie=kopnucí fotí=fotí pristáť=pristát ospravedlnenie=omuuva batéria=baterka signál=signál slabý=suabý bližšie=blíž slabá=suabá
víťaz=vícez zavrel=zavreu prehodil=prehodziu prehodila=prehodziua prievan=prúvan osemdesiat=osmdesát obloženie=obuožení hodiť=hodzit prstom=prstem šípkami=šipkama prehral=prohráu ziskom=ziskem stratou=strátú dlh=duh šťastie=ščescí dvadsaťjeden=dvacetjeden
prebral=prebrau prebrala=prebraua zarobil=vydzeuau svojom=svojem beriem=beru pustiť=puscit desiatka=desítka platia=puacá dolník=dolník začiatku=začátku rovnakom=stejném prevziať=prevzít stola=stoua decká=dzecka suchom=suchém pusť=pusc ollie=ollie manual=manual
požičať=pújčit zbieraj=sbíraj séria=série trikov=trikú počtom=počtem skončila=skončiua rotácia=rotácija kĺzať=kuzat
porozprávať=povyprávjat ôsmej=osmej skrátim=zkrácím deväťdesiatdva=devadesátdva nepovie=nepoví dozvedieť=dozvjedzet prvými=prvníma socializmu=socializmu belší=bjelejší opravia=opravjá mladí=muadí neutečie=neuteče nula=nula kilá=kila slovu=suovu nestalo=nestauo rozprávať=vyprávjat stodolári=stodoláré stoličkou=židlú peknou=peknú hodí=hodzí ponáhľam=ponáhlám nepopletiem=nepopletu hovoriť=vyprávjat haló=haló záclony=záclony
dieru=dzíru nepoviem=nepovím viedeň=vídeň košeľu=košilu zľavy=slevy stoosemdesiat=stoosmdesát odťahovke=odtahovce neponáhľaj=neponáhlaj dýchať=dýchat zdražela=podražjeua budeme=budem piecť=péct menšie=menší moravákom=moravákom zdochol=zdechu bolelo=boleuo obral=obrau poradiť=poradzit rozplakalo=rozpuakauo prádlo=práduo šesť=šest uterákov=ručníkú
vreciek=kapes vodičák=vodzičák vyhral=vyhráu polievať=polévat vrie=vre vyložiť=vyuožit čímkoľvek=čímkolvjek spáliť=spálit červenou=červenú sedmou=sedmú vrátiš=vráciš
nenačítala=nenačítaua klávesy=kuávesy teplota=tepuota ovládanie=ovládání ceruzkou=cerúzkú
vedel=vjedzeu žltá=žutá vymyslel=vymysleu veľké=velké pomalšie=pomalší krídlo=kríduo vedľajšej=vedlejšej klobásu=kuobásu sedím=sedzím tieni=sťínu futbalová=fotbalová smetiar=smeciar zavesiť=zavjesit vysypať=vysypat vziať=vzít smetiak=kýbel smeti=smeci
smetiarska=smeciarská smetiaku=kýbla zelenou=zelenú šípkou=šipkú radím=radzím šupkami=šupkama prémia=prémija smetiakov=kýblú jednou=jednú rukou=rukú formula=formule smetí=smecí fľaše=fuaše triediť=trídzit triedia=trídzá smrdí=smrdzí piatku=pátku chcela=scéua
najčistejšie=najčiščejší povolanie=povouání smetiakom=kýblem smetiaky=kýble vracia=vrací odovzdať=odevzdat väčšie=vječí letel=lecel vlažná=vuažná syrom=sýrem studená=studzená dedkove=dzedovy mikrovlnky=mikrovlnky dal=dau mohla=mohua upiecť=upéct
šiestej=šestej podpísať=podepsat profesionála=profesijonála tabuľka=tabulka tabuľke=tabulce dôvera=dúvjera počkať=počkat rozviazať=rozvázat najbližšie=najbližší profesionál=profesijonál profesionálka=profesijonálka rozviazaná=rozvázaná vzdychol=vzdychu
išiel=išéu vidíš=vidzíš slalom=slalom striel=strel dalo=dauo podpaľovať=podpalovat zďaleka=zdaleka základe=zákuadze videli=vidzeli lavičky=uavičky lavička=uavička nebol=nebyu nebola=nebyua povzbudzovať=fandzit povzbudení=fandzení vidí=vidzí zavolal=zavouau zavolá=zavouá utiekol=ucéku utiekla=ucékua
kontumácia=kontumace nezapískal=nezapískau strely=strely lopta=balón chytil=chyciu nájdeme=najdzeme zmeškal=zmeškau zmeškala=zmeškaua zapísal=zapsau roztrhal=roztrhau nevidím=nevidzím seď=sedz rozmýšľam=rozmýšlám posily=posily kužeľov=kuželú dlhšie=dýl hral=hráu hrala=hráua
hviezdičiek=hvjezdiček poslanca=poslanca majiteľ=majitel poriadnu=porádnú hodinu=hodzinu buldozér=buldozér medveď=medvjed kladivo=kuadzivo nakláňaj=nakuáňaj silnejšiemu=silnejšímu stĺpu=stuupu zdvihnúť=zdvihnút
sila=síua herkulove=herkulove stĺpy=stuupy šesťdesiat=šedesát kíl=kil zabrať=zabrat
pondelka=pondzelka nestíham=nestíhám jaterniciach=jaternicách predaj=predaj tvoj=tvój tvoje=tvoje
akceleráciu=akceleráciju sekať=sekat oveľa=ovela plynulejšia=plynulejšá
podať=podat súťaž=súťaž požiarny=požární hadice=hadzice prúdnicou=prúdnicú čiaru=čáru zhoď=zhoď prúdom=prúdem súťažiť=súťažit zatiahni=zatáhni svadobčanom=svadebčanom únoscami=únoscama odprevaď=odprovoď
povie=povjé vianocami=vánocama milosť=milost dovezie=dovezé mäsiara=rezníka miešaj=míchaj plň=pluň každému=každému zastavil=zastaviu dediny=dzedziny grázel=grázel grázelka=grázelka chlapec=kuuk
mami=mami odíď=odejdzi slovo=suovo odtiaľto=odeťto česť=čest napísať=napsat nechcel=nescéu pomáhal=pomáhau pomáhala=pomáhaua nevidí=nevidzí naháňal=naháňau naháňala=naháňaua bláznivá=bláznivá
horelo=horeuo nevynechal=nevynechau nevynechala=nevynechaua polievku=polífku tancoval=tancovau sedí=sedzí nevidela=nevidzeua viedli=védli hlavnú=Hlavnú spal=spau spala=spaua obtrhal=obtrhau
vlastný=vuastní platíš=placíš chodíte=chodzíte úrade=úradze kandidovať=kandidovat obecnom=obecném pohladenie=pohuadzení povesť=povjest krádeže=krádeže kazia=kazá ukladá=ukuádá láska=uáska
podarovať=darovat kyticu=kytku kytica=kytka zabila=zabiua posiela=posíuá nevládzem=nevuádzem bolia=bolá smiem=smím prosiť=prosit pozvanie=pozvání rodičov=rodzičú ľavá=levá naučil=naučiu
naučila=naučiua začiatočníka=začátečníka prinesie=prinesé podopieram=podpírám rodičom=rodzičom odtrhnúť=utrhnút nevidel=nevidzeu zíde=hodzí vidím=vidzím dežo=Dežo prichytenie=chycení rodičia=rodzičé
súhlasia=súhuasá chodíš=chodzíš nesieš=neséš prišiel=prišéu prišla=prišua pozeral=dzívau hodiny=hodziny polievka=polífka chlapče=kuuku poďakovať=podzekovat katkou=Katkú majou=Majú janom=Janem
mirom=Mirem kancelária=kancelár podal=podau každého=každého sľubuješ=slibuješ sľubujú=slibujú hlas=huas rozhlásil=rozhuásiu kosiť=kosit voľby=volby plat=puat hlási=huásí rozhlas=rozhuas
sviatok=svátek sľúbil=slíbiu kandidát=kandidát lacnejšie=lacnejší kohúti=kohúci kikiríkať=kokrhat siedmej=sedmej pláž=pláž morom=morem nesľubujem=neslibujem splním=spuním sľubuj=slibuj sľuby=sliby
začiatok=začátek počuť=čut zjedený=snedzený ľuďom=lidzom najviac=najvíc hlasov=huasú denne=denňe škodia=škodzá jednom=jednem sláviť=suavit nariadil=narídziu porazenie=porazení hasilo=hasiuo
vedrami=vjedrama hasenie=hasení neponáhľame=nehňáme doniesol=donésu silný=silní silná=silná zostala=ostaua tiež=též uniesli=unésli stúpil=stúpiu stúpila=stúpiua zlatá=zuatá peniažky=peňážky
cinkla=cinkua podlaha=poduaha mäkko=mjeko sálou=sálú pýtať=pýtat svadobčanov=svadebčanú strážiť=hlídat nevestou=nevjestú odprevadiť=odprovodzit povedal=povidau povedala=povidaua ponáhľate=hrnéte
dotknúť=dotknút páčkou=páčkú rodina=rodzina sály=sály prehnal=prehnau prehnala=prehnaua pustite=pusce červenie=červená dvadsať=dvacet nepúšťame=nepúščáme zjedla=snedua držal=držau obálky=obálky
nepovedia=nepovjá dupol=dupu vyšmykla=vyšmykua hladká=huadká doviezol=dovézu mäsiar=rezník prasklo=praskuo nepraskla=nepraskua nejdeš=nejdzeš neprihorel=neprihoreu umenie=umjení tlačenka=tuačenka
vrátiť=vrácit hrniec=hrnec chytiť=chycit naliať=nalít miešať=míchat plniť=plnit polky=půuky liek=lék neodišiel=neodešéu smädný=žízniví kotol=kotel zatvoriť=zavrít zatváral=zavírau ňou=ňú
mladé=muadé nemeral=nemeriu cítil=cíciu šiel=šeu uraziť=urazit zjedol=snedu jablko=jabuko zakázal=zakázau povel=povel vzdal=vzdau susedia=susedé odvedľa=vedle hadica=hadzica bielu=bíuú mier=mir
zaseklo=zasekuo minulý=minuuý dôchodcovia=dúchodcé barlami=berlama zavolaj=zavouaj kamarátov=kamarádú súťažíme=súťažíme prídeme=prídzeme nehanblivec=nehamba nehanblivica=nehamba
rade=rade gajarov=gajar voľnej=volnej inde=inde špeciál=špecijál vyzvať=vyzvat plno=puno spojenie=spojení kamarátom=kamarádem prerušilo=prerušiuo neplatí=neplací spojiť=spojit pozvať=pozvat
prehliadačmi=prohlížečama môžu=móžu poslať=posuat kopírovať=kopírovat skutočnom=opravdovém mužstiev=mužstev proti=proci začať=začat prehrať=prehrát video=video playlist=playlist videá=videa záložka=záložka
blokovanie=blokování reklám=reklam vlož=vuož skladbu=pjesničku okienko=okénko zostať=ostat viditeľné=vidzitelné hlasitosť=huasitost playlistu=playlistu audio=audio voľné=volné odkiaľ=odkál neprehral=neprohráu
mnou=mnú zakývať=zakývat idete=idzete špagátika=špagátku chyť=chyt piesok=písek prednosť=prednost kruhovom=kruhovém objazde=objezdze spýtať=opýtat futbal=fotbal vyhrať=vyhrát čias=času behalo=behauo okuliare=okuláry
strieľaj=strílaj podrazenie=podražení lopatky=uopatky víťazné=vícezné bojovať=bojovat lopaty=uopaty udrie=uderí guľa=kula žaluď=žalud začiatočník=začátečník sedíš=sedzíš biele=bíué čierne=černé biely=bíuý čierny=černý
tretíkrát=tretíkrát postavenie=postavení ťahov=tahú brania=braní pešiaka=pešáka partia=partyja ťahu=tahu rozmýšľa=rozmýšlá pešiak=pešák partiu=partyju ostal=ostau kartami=kartama prilož=priuož ťaháš=taháš ďalšom=dalším kariet=karet
štamgasti=štamgasci rozdať=rozdat čokoľvek=cokoliv prihoď=prihodz dolníka=dolníka pravidlá=pravidua
ak=jesli akcia=akcija ako=jak aktívna=aktívní aktualizácie=aktualizácije alebo=lebo áno=nó autobusom=autobusem babka=bapka basou=basú bežia=bežá
bicykel=kouo blázon=buázen bol=byu bola=byua boli=byli bolo=byuo budíš=budzíš byť=byt bývam=bývám celá=ceuá celé=ceué celú=ceuú celý=ceuý cestou=cestú
cez=pres cieľ=cíl cieli=cíli cintorín=krchov cítim=cícím citlivosť=citlivost čakaj=čekaj čakajú=čekajú čašníčka=šenkérka čelom=čelem človek=čuovjek
čo=co čoho=čeho čomu=čemu ďalej=dál ďalší=další ďalšia=další ďalšie=další ďalším=dalším ďalšiu=další dať=dat dedina=dzedzina dedinou=dzedzinú
dedinu=dzedzinu dedo=dzedo deje=dzeje deti=dzeci deťom=dzecom dievča=dzífča dievčatá=dzífčatá dlho=duho dnešná=dnešní dnu=dovnitra dohľad=dohled
dohrala=dohráua dokopy=dohromady dolu=dolú dom=dúm domom=domem domov=dom dostal=dostau dostala=dostaua dotiahnuté=dotáhnuté dovnútra=dovnitra
drahí=drazí drobnosti=drobnosci dvanásť=dvanáct dvíha=zdvihá dvíhame=zdviháme ešte=eščé fašiangov=fašanku fašiangový=fašankový fičák=fičák každom=každém úderov=úderú krytie=krytí škôlke=škúlce škôlka=škúlka úvodná=úvodní mantinely=mantinely svetlá=svetuá malé=maué fúkať=fúkat
futbalové=futbauové gajaranom=Gajaranom gajaroch=Gajarích gráfovou=Gráfovú guláš=guláš guláša=guláša hanba=hamba hanbi=hambi hľadá=hledá hľadaj=hledaj
hľadám=hledám hladný=huadný hliadka=hlídka hneď=hnet hodín=hodzin hodinách=hodzinách hodov=hodú hostí=hoscí hostia=hoscé hovorím=vyprávjám hranie=hraní
hrať=hrát chce=sce chcel=scéu chcem=scu chceš=sceš chlapci=chuapci chlapi=chuapi choď=chodz chodcov=chodcú chodí=chodzí chodia=chodzá chôdza=chodzení
chvíľu=chvílku chýba=chybí chytia=chytnú chytili=chycili chyťte=chycce iba=enem idem=idu inak=inač inom=iném inštalácia=inštalácija ísť=ít ja=já
jazdca=jezca jazdíš=jezdzíš jazdiť=jezdzit jazero=jezero jedenástej=jedenáctej ježišmária=ježišmarjá kamoš=kamarád kašlem=kašlu keď=ket
kedykoľvek=dycky klaksón=trúba kláves=kuáves klikom=klikem kľúč=klíč kľúča=klíča koláč=kouáč koláča=kouáča koláče=kouáče kolená=kolena kolene=koleni
koliesko=kolečko koľko=kolik kolo=kouo kolobežka=kolobježka koniec=konec kopnúť=kopnút korbáča=kocara korbáčmi=kocarama kostol=kosteu kostola=kostela
kostole=kosteli kôň=kúň kráľ=král krčma=šenk krčme=šenku kto=gdo ktorá=kerá ktoré=keré ktorého=kerého ktorí=kerí ktorý=kerý ktorýkoľvek=kerýkolvek kúpil=kúpiu kúpiť=kúpit
ľahnúť=lehnút lámp=lamp ľavé=levé ľavý=levý len=enem lenivá=líná lieň=lín lístok=lístek loviť=chytat ľudí=ludzí ľudia=ludé ľuďmi=ludma májom=májem
malá=mauá malo=mjeuo maľované=malované malý=mauý maslo=másuo mať=mjet mäso=maso medovníkové=marcipánové meno=méno mesiac=mjesíc metrov=metrú
mieste=míste miesto=místo milú=miuú misia=misija misie=misije misiou=misijú misiu=misiju mladá=muadá mládež=muádež mostíky=mostky môj=múj môže=múže
môžem=múžu môžeš=múžeš múr=zedz muž=chuap myšou=myšú načítania=načícání načítava=načítá načítavam=načítám nahlásiť=nahuásit nainštalovať=nainštalovat
nájdem=nájdu najprv=nejprv nakladačku=nakuadačku nákladiak=nákladák nalievajú=nalévajú napadnutie=napadnucí naraz=naráz nasadni=nasedni
nasadnúť=nasednút nastavenia=nastavení nastaveniach=nastaveních nastúpiť=nastúpit navrhnúť=navrhnút návštevu=návščevu návštevy=návščevy nebolo=nebyuo
nedarujem=nedaruju nedávame=nedáváme nedeľa=nedzela nedospal=nedospau nehovor=nevyprávjaj nehovorím=nevyprávjám nechať=nechat nejako=nejak nemôžem=nemúžu
neodošle=nepošle neodošleš=nepošleš nepodarilo=nepodaruo nepohol=nepohnul nepozdravila=nepozdravjua nepozeraj=nekukaj neprisadneš=neprisedneš
neskôr=pozdzej nešlo=nešuo neudrie=neuderí neudrieš=neuderíš neurobil=neudzeuau neutekaj=neucekaj nevie=neví nevieš=nevíš nič=nic nie=né niečo=neco
niekoho=nekoho niekto=negdo nikdy=nigdy nikto=nigdo nižšie=nižší novší=novjejší obce=dzedziny obci=dzedzine obcou=dzedzinú obíď=obejdzi
obídené=obejité objednať=objednat obliata=oblitá oddýchnem=oddýchnu odchádza=odjízdzá odložiť=oduožit odohraný=odehraný odošle=odešle odpojil=odpojiu
odraziť=odrazit odviezť=odvézt okolo=okouo okúpať=okúpat omši=mši omšu=mšu opäť=zas opití=opilí opravené=spravené opravuj=spravuj opustenia=opuščení
ostatnými=ostatníma ostriež=okún ostrosť=ostrost otáčanie=otáčání otvorené=otevrené otvorený=otevrený otvorí=otevre otvoríš=otevreš otvoriť=otevrít
ozdobia=ozdobjá palicou=palicú paličkou=paličkú pamätá=pamatuje pamiatku=památku paradajky=rajčáky parkom=parkem parou=parú päsť=pjesc päsťou=pjescú
päť=pjet pečie=peče pekne=pjekne pekný=pjekný peňazí=penez peniaze=peníze pešo=pjéšky pi=pí piatej=pátej piatok=pátek plačky=puačky plávaš=puáváš
plné=puné plný=puný plochu=puochu plotica=puotica počítať=počítat poď=podz podľa=podle poďme=podme podopri=podepri podoprieť=podepréc poďte=podzte
pohárov=pohárú pohľad=pohled pohladkať=pohuadzit pohľadu=pohledu pohostinstvo=hospoda pochovávanie=pochovávání pokojnými=pokojnýma policajti=policajci
polícia=policija polícii=policiji políciu=policiju polnoci=púnoci polož=pouož pomaly=pomauy pondelok=pondzelí poobede=odpoledne poplač=popuač
popoludní=odpoledne porcii=porciji porovnanie=porovnání porovnať=porovnat posunúť=posunút potiahni=potáhni potiahnuť=potáhnut potom=potem
povedať=povjedzet povedia=povjá povedzte=povjezte poviem=povím pozdraviť=pozdravit pozície=pozicije pozícii=poziciji požičaj=pújč pôjde=pújde
práve=zrovna pre=pro predvyplnený=predvypunený prehliadač=prohlížeč prejdi=prejdzi prejsť=prejíct preliezť=prelézt prenasleduje=honí prepnúť=prepnút
prepustená=propuščená prepustený=propuščený preskočiť=preskočit presunie=presune pretože=proto priame=prímé priamo=rovno priblíženie=pribuížení
pridať=pridat prihlásenia=prihuášení prichádza=prijízdzá pripájam=pripájám priveľa=moc priviazať=privjázat pršať=pršat prútia=prúcí pusti=pusť
pustím=puscím pustíš=puscíš rádio=rádijo radšej=rači raz=ráz reálny=opravdový reštarte=restarte reštartovať=restartovat reštartuje=restartuje
reštartuješ=restartuješ riadku=rádku robia=robjá rokov=rokú rovnako=stejne rozhodca=rozhodčí rozlievaš=rozlévaš rýchlejšie=friščej rýchlo=friško
rýchly=friškí sála=sál satelitná=satelitní satelitnú=satelitní sebou=sebú sedem=sedum sekala=sekaua silák=siuák sily=síly skočiť=skočit
skontrolovať=zkontrolovat skontroluj=zkontroluj skôr=spíš skryť=schovat skús=zkus skúsiť=zkúsit skutočné=opravdové skutočný=opravdový
skutočných=opravdových slávnosti=suávnosci slnka=suunka slnko=suunko slzy=suzy smere=smeru smie=smí smútiaci=smutní smútku=smutku snímkami=snímkama
som=sem spanilá=spaniuá spanilú=spaniuú spať=spat späť=spátky spia=spjá spievala=zpívaua splnená=spunená spoločenského=společenského
spoločenskom=společenském spoločenský=společenský spoločenským=společenským spolu=spolem spomaľ=zpomal spoza=zpoza spustí=spuscí spusti=spusť
spustiť=spuscit srdce=srdco srdiečka=srdéčka sťahujem=stahuju stále=furt stalo=stauo stáť=stát stavanie=stavjání stiahnutá=stáhnutá stlač=stiskni
stláčaj=mačkaj stlačením=stisknucím stolom=stolem stôl=stúu stredisku=stredzisku strela=streua striedajú=strídajú stuhami=pantlama stuhu=pantlu
stuhy=pantle súkromie=súkromí suseda=súseda susedov=súsedú svadbe=svatbe svetlo=svjetuo šibačka=šlahačka šibať=šlahat škola=škoua školská=školní školský=školní školskom=školním ovál=ovál oválu=oválu pavilón=pavilón pavilónu=pavilónu pavilónmi=pavilónama pripraviť=pripravit pípnutie=pípnucí prešľap=prešlap doskou=deskú
šliapeš=šuapeš šprintuj=upaluj štípe=ščípe šťuka=ščika štyri=štyry štyridsať=štyrycet ťa=ca ťahá=táhá ťahaj=táhaj ťahanie=táhání takomto=takovém
takou=takú teba=tebe tebou=tebú teraz=fčil tie=ty tiene=stíny ticho=cicho tlačidlo=tuačítko točia=točá toľko=tolik traktorov=traktorú tu=tady
tvoj=tvúj ubehlo=ubjehuo udicu=udzicu udrieť=uderit ujdi=ucec ujsť=ucéct ukázať=ukázat ukladanie=ukládání ukončiť=ukončit ukradnúť=ukradnút
uložená=uuožená uložené=uuožené uloženými=uuoženýma uložiť=uuožit unikla=unikua unikol=unikeu ušla=ušua utekaj=ucekaj utorok=úterek uviazané=uvázané
uvidia=uvidzá uvidíš=uvidzíš uvoľniť=uvolnit vajce=vajco vajcia=vajca včera=fčéra vďaka=dzekuju veď=dyk vedieš=vedzeš veľa=moc veľká=velká
veľkej=velkej veľkonočný=velikonoční veľký=velký veľmi=velice verzia=verzija verzie=verzije verziu=verziju vešia=vješá veteránov=veteránú viac=víc
videla=vidzeua vidieť=vidzet vidíte=vidzíte vie=ví viem=vím vieš=víš vietor=vjetr víťazstvo=vítazství vládzeš=zvuádáš vlastných=vuastních vode=vodze
vodou=vodú vojdi=vlez volá=vouá volaj=vouaj volám=vouám volaná=vouaná voliteľné=volitelné voľná=volná voľne=volne von=ven vplyvom=vplyvem
vpravo=napravo vráť=vrac vŕbového=vrbového vstup=vchod však=šak všetci=šeci všetko=šecko všetky=šecky všimla=všimua vtedy=tehdy výčape=šenku
výdrž=výdrž vyhlásia=vyhuásá vylepšenie=vylepšení vymazať=vymazat vypil=vypiu vypiť=vypit vypršal=vypršau vyschlo=vyschuo vystúpil=vystúpiu
vystúpila=vystúpiua vystúpiť=vystúpit vyšibaná=vyšlahaná vyšibať=vyšlahat vyššie=vyšší vytiahli=vytáhli vytiahnu=vytáhnu vytvoril=udzeuau vzdať=vzdat
vždy=dycky záhorí=Záhorí záhoria=Záhoria záhrady=zahrady zahrať=zahrát zajtra=zítra základná=základní zákrutách=zatáčkách zaplakať=zapuakat
započítať=započítat zase=zas zastaviť=zastavit zatancovať=zatancovat zatiaľ=zatým zatknutá=zavretá zatknutý=zavretý zatvorené=zavrené zavolám=zavouám
priestupok=prestupek policajtom=policajtem nezavadzia=nezavadzá stĺp=stup pásť=pásc kľučke=klice vybaviť=vybavit vystydla=vystydua opustite=opusce letíš=lecíš vlak=vuak behať=behat
vyperie=vypere nezložil=nesuožiu seklo=sekuo okopávania=okopávání zemiakov=zemákú masť=masc diviaka=dzivočáka hlasnejšie=huasitejš potichu=pocichu jedol=jedeu šál=šál prídem=prijdu
rezňov=rízkú rohom=rohem prasiatko=prasátko dala=daua predpoveď=predpovjedz stupňov=stupňú rieku=reku neplač=neplač sledovatelia=sledovatelé štyria=štyré srdiečko=srdéčko
diskotéka=diskotéka druhom=druhém poschodí=poschodzí kľúče=klíče prízemia=prízemí poschodie=poschodzí bytovkou=bytovkú výťah=výtah zavrela=zavreua hnedými=hnedýma vlastne=vuasne
udrel=uderiu človeka=čuovjeka udrela=uderiua nastaviť=nastavit požičal=pújčiu opýtania=optání požičala=pújčiua farou=farú počul=syšeu susede=súsedze obtrhal=otrhau obtrhala=otrhaua
plakala=puakaua neospravedlnil=neomuuviu neospravedlnila=neomuuviua odviedli=odvédli panie=paní volali=vouali kosil=kosiu kosila=kosiua nezvýšilo=nezbyuo hriech=hrích hriechy=hríchy
tretí=trecí milosrdná=milosrdná lož=uež spoveď=zpovjedz kľačíš=klečíš nezbierajú=nezbírajú buď=budz vyparatil=vyparaciu vyparatila=vyparaciua nebesiach=nebesích zaručil=zaručiu
odkladá=odkuádá priznať=priznat oľutovať=litovat pokánie=pokání záclonkou=záclonkú objednania=objednání nechal=nechau lavicou=lavicú tečie=teče uštiplo=uščípuo spravilo=udzeuauo
preventívne=preventývne učil=učiu kráľovná=královná tlieska=tleská vchodom=vchodem malačanov=Malačanú biela=bíuá svietiš=svícíš
zapotíš=spotíš utieranie=utíráňí behom=během zavlažovač=krópič sliepka=slépka vlna=vuna videa=videja kýchnutie=kýchnutí lakťa=lokca podpätku=opatku hrebeňom=hrebenem
kolien=kolen kĺby=kuby šiltovka=šiltofka desať=deset neukladajú=neukuádajú neukladá=neukuádá stlmenie=stlmeňí stlmiť=stlmit založ=zauož založiť=zauožit hráčov=hráčú viacerých=vícej
názov=názef otočiť=otočit chlap=chuap pleť=plet vlasov=vuasú okuliarmi=okulárama dlhý=duhý tielko=tílko kraťasy=kracasy pôvodný=púvodní vzhľad=vzhled upraviť=upravit oblečenie=oblečeňí zariadení=zarízeňí
uhnúť=uhnút vlastnými=vuastníma očami=očama
svedkovia=svedkové kolegovia=kolegové pomaľoval=pomalovau krajšie=krajší vložení=vložení kľúčom=klúčem nastriekal=nastríkau cudziu=cudzú nastriekala=nastríkaua čítal=čítau
žihľave=žihave ležala=ležaua desaťeurovka=desaceurovka žihľava=žihava pálila=páliua zálohované=zálohované hlavy=huavy vynadala=vynadaua odskákala=odskákaua trafila=trefiua stálo=stáuo
pokladnička=pokuadnička obsahom=obsahem nehlási=nehuásí pokosiť=posékat krovinorezom=krovinorezem ušiach=uších hučať=hučat steblo=stébuo voľbami=volbama narastie=naroste burinou=burinú
pokosil=posékau pokosila=posékaua sliepku=slepicu spásalo=spásauo kozou=kozú nastriekaš=nastríkáš uvidí=uvidzí striekať=stríkat hliadkou=hlídkú dioptrie=dyjoptrije vyťahuje=vytahuje
nedovolal=nedovouau maľuje=maluje kredit=kredyt vandal=vandal
vypnúť=vypnút poriadku=porádku vyhodiť=vyhodzit vodiča=šoféra zavrieť=zavrít zazvoniť=zazvonit zbaliť=sbalit zbohom=zbohem zdieľať=zdzílet zdravie=zdraví zdravotnom=zdravotním zelenom=zeleném zhodiť=shodzit
zízaš=čumíš zlodej=zuodzej zlodeja=zuodzeja znížiť=znížit znova=zas zobrazenie=zobrazení zobraziť=zobrazit zobudil=zbudziu zobudila=zbudziua
zobudiť=zbudzit zostaňte=zostante zostavení=zestavení zrazil=zraziu zrazila=zraziua zrušiť=zrušit zvoniť=zvonit žblnk=žbunk žiadne=žádné žiadny=žádný
žlté=žuté žltých=žutých žrďami=žrdzama
kaziť=kazit navíjať=navíjat nebudeš=nebudeš nesmie=nesmí voľný=volný
výstrel=výstrel vlastné=vuastné dievčatám=dzífčatom korbáčom=kocarem stačilo=stačiuo susedom=súsedom nechytíš=nechycíš
uliciach=ulicách vyrezávanými=vyrezávanýma tekvicami=tykvama tekvica=tykva svieti=svící strašidlám=strašidlom príde=dojde vínom=vínem odpáľ=odpál
sladkosti=suadkosci poriadne=porádne cukríkov=cukríkú zdravia=zdraví šťastia=šťascí knôt=knot najlepšie=najlepší polnoc=púnoc ubehol=ubjehel
počasie=počasí dážď=déšč obdobia=období
spiatočka=spátečka kĺže=kúže plávať=puávat lodenica=lodzenica člny=čuny chodilo=chodziuo prať=prat člnoch=čunoch nedeľu=nedzelu hučalo=hučauo
dôchodok=dúchodek nikde=nihde spieva=zpívá nejde=nejde našiel=našeu vestou=vestú polície=policije bielizeň=prádlo mala=mjeua videl=vidzeu
prechladneš=nastydneš daždi=déšči neklame=neuže čiapku=čepicu berie=bere zaujímalo=zajímauo nepostavia=nepostaví napiekla=napékua pôst=púst
dedine=dzedzine počúval=posúchau počúvala=posúchaua ďalších=dalších lavičkách=uavičkách nevadí=nevadzí zabudnúť=zapomnít kolá=koua pódiu=pódiju
kapely=kapeue tlieskajú=tleskajú
dverami=dverama vrátil=vrácil regálov=regálú dovidenia=dovidzeňá
priniesol=prinéseu kostolom=kostelem dosť=dost chuť=chut tabuľa=tabua telku=telku plná=puná masťou=mascú cibuľou=cibulú placky=puacky horčicou=horčicú vstať=stat
niektoré=nekeré traktorom=traktorem obilie=obilí siať=sít pol=púl orať=orat krúti=krúcí hlavou=huavú vlastnej=vuastnej príď=dojdzi prídu=dojdú obchode=obchodze
rieka=ríka lieky=líky moravou=Moravú čln=čun volajte=vouajte zavolajte=zavouajte utekajte=ucekajte neutekajte=neucekajte choďte=chodzte prilbu=helmu malaciek=Malacek
ťahať=táhat kúpať=kúpat hovorila=povidaua rozniesť=roznést vypočuť=vyposúchat streľba=strelba vlasec=vuasec praskol=praskeu vyvliekla=vyvlékua makom=makem tichá=cichá
začalo=začauo ovocie=ovocí vojsť=vejít sladkosť=suadkost sladkostí=suadkoscí rastie=roste vyspať=vyspat najesť=najest pozerať=kukat málo=máuo chladnička=chuadnička
chlieb=chléb zemiaky=zemáky zemiakové=zemákové ďakujem=dzekuju ďakujeme=dzekujeme jablká=jabuka špargľa=špargla klobása=kuobása zaplatiť=zapuacit nezaplatený=nezapuacený
použiť=použit mäsiarstvo=masárství tancovať=tancovat šťastný=ščastný odpáliť=odpálit zmeniť=zmenit obecný=obecní polia=pola zohrej=zahrej zohrejte=zahrejte
čiare=čáre strieľať=strílat lavičke=uavičke nevedie=nevede čiary=čáry doľava=doleva vybrať=vybrat hlaveň=huaveň smerom=smerem páľ=pal bodov=bodú hlásim=huásim papier=papír odísť=odejít
vedľa=vedla zadržať=zadržat pištoľ=pištol guľovnica=gulovnica presunúť=presunút miesta=místa navigovať=navigovat skutočnosti=skutečnosci pretiahni=pretáhni stiahnutých=stáhnutých
súborov=súború skutočnosť=skutečnost skutočnosťou=skutečnoscú zapisovať=zapisovat pribudlo=pribuduo napríklad=napríkuad poschodia=poschodí podrobnosti=podrobnosci odobrať=odebrat vytvoriť=vytvorit
neuložené=neuuožené ukladať=ukuádat stiahnu=stáhnu navedie=navede
silnejšia=silnejšá oblúkom=oblúkem zvonilo=zvoniuo nechala=nechaua obuť=obut vyzuť=vyzut tvrdšia=tvrdšá ľadu=ledu ľad=led zišiel=zešeu zišla=zešua opýtať=opýtat plašíš=plašíš mal=meu pláva=pláve skúšal=skúšau pivom=pivem ťuk=ťuk hodinky=hodzinky zobudíš=zbudzíš pamätáš=pamatuješ desiatej=desátej hviezd=hvjezd lepšie=lepší fľašu=flašu hlavne=huavne pustíme=puscíme platí=plací nepustí=nepuscí pokecať=pokecat pripiť=pripit dlhá=duhá nechoď=nechodz nami=nama zabudol=zapomeu úlohu=úuohu netlačiť=netuačit odpísať=opsat matiku=matyku šmykľavke=šmýkačce
faul=faul trafil=trefiu loptu=balón lopty=balóna lopte=balóne loptou=balónem tlačidlá=tuačítka tlačidlom=tuačítkem sklz=skuz oslavu=osuavu osláviť=osuávit osláv=osuav tvojom=tvojem vráti=vrácí
odosielam=posílám obrázkami=obrázkama odoslať=poslat odoslané=poslané neodoslané=neposlané hlásenie=huášení
sklo=skuo blatom=buatem zemiakovým=zemákovým šalátom=šalátem tatárkou=tatárkú mlieko=mléko fazuľa=fazula futbalový=fotbalový štadión=stadijon školy=školy hala=haua strede=strede vyspovedať=vyspovjedat pomodliť=pomodlit prečítať=prečítat hádzať=házat kôš=koš
fandiť=fandit pizzéria=pizérija oslavou=osuavú podojiť=podojit nahádzať=naházat mlieka=mléka kofolou=kofolú riaditeľstvo=reditelstvo preplávať=prepuavat tlaky=tuaky vyliezť=vylézt nabrúsiť=nabrúsit simulátor=simulátor regenerácia=regenerácija vypýtať=vypýtat ošetriť=ošetrit čakať=čekat
prehrabať=prehrabat uličkou=uličkú zľavnených=zlevjených ubytovať=ubytovat hotelovú=hotelovú televíziu=televizu recepciu=recepciju pozrieť=podzívat hľadaných=hledaných vyskúšať=zkusit slnečnica=suunečnica napiť=napit tabuľu=tabulu oddýchnuť=oddechnút
slamená=suamjená lanovka=lanofka lanovkou=lanofkú filmári=filmári belasých=belasích zviezť=svézt pohotovosti=pohotovosci filme=filmje skandovať=skandovat belasými=belasíma pohárom=pohárem hádať=hádat hľadať=hledat pečiatku=razítko miestnom=místním rozložiť=rozuožit deku=deku kuchajde=Kuchajdze zistiť=zjiscit
miletičova=miletičova vladimíra=vladimíra prievoz=prievoz bývalá=bývauá delfín=delfín delfíne=delfíne ružinov=ružinov letisko=letisko zlaté=zuaté zlatých=zuatých piesky=písky pieskoch=pískách zjednávať=zjednávat petíciu=petíciju priniesť=prinést rapidom=rapidem zimnom=zimním bezpečnostnou=bespečnostnú kontrolou=kontrolú zložiť=suožit posteľ=postel nosiť=nosit
cyrila=cyrila devín=devín rozhľadňa=rozhledna devínskej=devínskej dunajom=dunajem reštaurácia=reštaurácija devínska=devínska cyklomost=cyklomost slobody=svobody chorvátov=chorvátú automobilka=automobilka kociek=kostek plánu=plánu ríbezlák=ríbezlák vypáliť=vypálit dela=djela počesť=počest vlieva=vlívá panenskou=panenskú vežou=vježú oberať=oberat ríbezláka=ríbezláka vybehnúť=vybjehnút schodov=schodú rozhľadňu=rozhlednu tkať=tkat naučiť=naučit žraločí=žraločí nafúkať=nafúkat cyklistom=cyklistom odrobiť=odrobit
koloničova=koloničova kúria=kúrija ábela=ábela kultúrny=kultúrní peklo=peklo floriána=florijána sedembolestnej=sedembolestnej ľudový=lidový vila=vila modelárske=modelárske šliapať=šlapat zoradiť=zoradzit roztočiť=roztočit čerpadlo=čerpadlo vláčiky=vláčiky rušňom=mašinú leštiť=leščit prikladať=prikládat burčiak=burčák sprievode=průvodze bakchom=bakchem strihať=stríhat pozemnom=pozemním skákať=skákat váľať=válat lokše=lokše viť=vit veniec=venec lipami=lipama púšťať=púščat modelom=modelem lietadla=letadla
mikuláša=mikuláša rozhľadňou=rozhlednú hať=hat haťou=haťú malom=mauém paroháčov=parohácú detské=decké navážiť=navážit kila=kila prezrieť=prehlédnut expozíciu=expozíciju dohodnúť=dohodnút krčmárom=hostinským sladinu=suadinu zobrať=vzít štrúdľu=štrúdl stolný=stolní súťažný=súťažní mrkvou=mrkvú pomôcť=pomoct rozcvičkou=rozcvičkú zaradiť=zaradzit obliecť=obléct opekať=opékat rozhojdať=rozhojdat nahodiť=nahodzit baliť=balit splav=spuav precvičiť=precvičit penalty=penalty
galéria=galérija danubiana=danubiana divoká=divoká santino=santino základňa=zákuadna paintball=paintball viecha=vícha antická=antická gerulata=gerulata kaštieľa=kaštíla sľuk=sľuk jarovskom=jarovském
rozjímať=rozjímat vedrom=vjedrem namaľovať=namalovat vyjsť=vyjít navliecť=navléct pití=pití zísť=sejít perejami=perejama odniesť=odnést rybaciu=rybací najpálivejšiu=najpálivjejší zajazdiť=zajezdzit
vydrhnúť=vydrhnút valce=válce kopať=kopat vyrezať=vyrezat zaspievať=zazpívat zborom=sborem koštovať=koštovat vzoriek=vzorek strašiť=strašit mikulášovi=mikulášovi obzrieť=prohlédnut spočítať=spočítat
legionárom=legijonárem zlepiť=slepit model=model vbehnúť=vbjehnút vyžehliť=vyžehlit sukieň=sukní archeológmi=archeologama maltu=maltu cimburie=cimburí preväzovať=prevazovat zaplávať=zapuavat rusovskom=rusovském
zatáčať=zatáčat vzal=vzau vysadil=vysadziu šoférovať=šoférovat člne=čune brzdíš=brzdzíš nepádloval=nepáduovau prevrátili=prevrácili doplával=dopuávau uľavilo=ulaviuo
`;

/** Words the sound rules would spoil: names, loan words and everyday words people say the Slovak way. */
const SAME = `
billa lidl hotel brnianska slovnaft shell delikana
cookies hosting vercel
analytics apríla autíčka bude budeš budov build calypso classic close controls custom deň detaily dev filter formulár gól góóól help hlavná hlavnej
ide ideme ideš jeden každej kde kolotočári kolotoče kostelník labute lak lásky lls low mail malacky matelko matelku medium nebude neprejdeš obnov
pizzeria pizzerie plyn profil reklamy reťazák reťazáku šlahačka študentka štýl telocvičňa templ trať ťukaj ťukni úder view vklad vkladu volant
zvestovania
čísla číslo malým decembra zvonil plachte vystrašil strašidlo pokladni
holland octavia felicia
bratislavy halloween hostinec ilona kofola silvester telka tip
kľakanica klzisku dvojiciach
formulára malokalibrovka navigácia navigáciu nesedí položka prehliadači revolver strelnica strelnici terčom vyplnený ďalekohľadom
`;

/** Two or three words that become something else together. */
const PHRASES: [RegExp, string][] = [
  [/(?<!\p{L})nie je(?!\p{L})/gu, 'neni'], [/(?<!\p{L})Nie je(?!\p{L})/gu, 'Neni'],
  [/(?<!\p{L})nie si(?!\p{L})/gu, 'nejsi'], [/(?<!\p{L})Nie si(?!\p{L})/gu, 'Nejsi'],
  [/(?<!\p{L})nie sú(?!\p{L})/gu, 'nejsú'], [/(?<!\p{L})Nie sú(?!\p{L})/gu, 'Nejsú'],
  [/(?<!\p{L})NIE JE(?!\p{L})/gu, 'NENI'], [/(?<!\p{L})čísla domov(?!\p{L})/gu, 'čísla domú'],
  [/Šibačka \(šlahačka\)/g, 'Šlahačka'],
  [/(?<!\p{L})Dobrý deň(?!\p{L})/gu, 'Dobrý dzeň'],
  [/(?<!\p{L})po polnoci/gu, 'po púnoci'],
];

const words = new Map(WORDS.trim().split(/\s+/).map((pair) => pair.split('=') as [string, string]));
for (const word of SAME.trim().split(/\s+/)) words.set(word, word);

/** What the dialect does with a Slovak word nobody has written down here. */
export function bySound(word: string): string {
  if (word.length < 3) return word;
  return word
    .replace(/ovia$/, 'ové').replace(/ť$/, 't').replace(/ou$/, 'ú').replace(/ami$/, 'ama').replace(/ými$/, 'ýma').replace(/(..)ov$/, '$1ú').replace(/(...)om$/, '$1em').replace(/iu$/, 'ú')
    .replace(/dia$/, 'dzá').replace(/tia$/, 'cá').replace(/([bpvm])ia$/, '$1já').replace(/ia$/, 'á').replace(/nie$/, 'ní').replace(/([šžč])ie$/, '$1í')
    .replace(/([bpvm])ia/g, '$1ja').replace(/ia/g, 'á').replace(/ie/g, 'í').replace(/ô/g, 'ú').replace(/([bpvm])ä/g, '$1je').replace(/ä/g, 'a')
    .replace(/šť/g, 'šč').replace(/št(?=[ií])/g, 'šč').replace(/ď/g, 'dz').replace(/d(?=[eéií])/g, 'dz').replace(/ť/g, 'c').replace(/t(?=[ií])/g, 'c')
    .replace(/l(?=[aáoóyý]|$|[bcčdfghjkmnňpqrřsštvzž])/g, 'u').replace(/ľ/g, 'l').replace(/ĺ/g, 'l').replace(/ŕ/g, 'r');
}

/** Whether the dictionary knows the word; the test uses it to find new words the rules would change unseen. */
export const known = (word: string): boolean => words.has(word);

function word(w: string): string {
  const small = w.toLowerCase();
  const found = words.get(small);
  // An unknown word with a capital is most likely a name
  if (found === undefined) return w === small ? bySound(w) : w;
  if (found === small) return w;
  if (w === small) return found;
  return w.length > 1 && w === w.toUpperCase() ? found.toUpperCase() : found[0].toUpperCase() + found.slice(1);
}

const done = new Map<string, string>();

/** The Slovak text in the dialect. Tags, keys in brackets, addresses and the names in `keep` stay as they are. */
export function zah(sk: string, keep = ''): string {
  const key = keep + '\n' + sk;
  let out = done.get(key);
  if (out === undefined) {
    const names = new Set(keep.match(/\p{L}+/gu));
    out = PHRASES.reduce((t, [from, to]) => t.replace(from, to), sk)
      .replace(/<[^>]*>|&\w+;|https?:\S+|\{\w+\}|\[[^\]]*\]|\([^)]*npm run[^)]*\)|\p{L}+/gu, (part) => (/^\p{L}+$/u.test(part) && !names.has(part) ? word(part) : part));
    if (done.size > 3000) done.clear();
    done.set(key, out);
  }
  return out;
}
