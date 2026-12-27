import type { Patch } from '../protocol/blocks';
import { SOUNDS, findSound, type Sound } from './sounds';

// Tone names under each tone button, in the order of the GO:KEYS owner's manual (Tone List).
const LISTS: Record<string, string> = {
  Piano: "StageGrand|ConcertGrand|Pop Piano|Rokkin' pF|Mellow Tune|Phase EP|Pure EP Trem|sin(EP)|FM EP mix|Pop Bell|Frends Bell|D50Fantasia|Fairy Piano|Grand Hall|Piano+Str|Piano+Pad|Layers|Rapsody|Dyno EP|SA Dance Pno|TEL Stage EP|Back2the60s|Mk2 Stg phsr|TineEP+Pad|Wurly Trem|Vintage Tine|Pulse Clavi|Snappy Clavi|Funky D|Biting Clavi|BPF Clavi Ph|EP Bell|Candy Bell|J-Bell|Chime|Vibe Trem|50`SteelDrms|Housechord|Piano 1|Piano 1w|European Pf|Piano 2|Piano 2w|Piano 3|Piano 3w|Honky-tonk|Honky-tonk 2|E.Piano 1|St.Soft EP|FM+SA EP|Wurly|E.Piano 2|Detuned EP 2|St.FM EP|EP Legend|EP Phase|Harpsichord|Coupled Hps.|Harpsi.w|Harpsi.o|Clav.|Pulse Clav|Celesta|Glockenspiel|Music Box|Vibraphone|Vibraphone w|Marimba|Marimba w|Xylophone|Tubular-bell|Church Bell|Carillon|Tinkle Bell|Echo Drops|Echo Bell|Echo Pan|Star Theme",
  Organ: "Pop Organ|B Org|Perc Organ|Rochno Org|HardRockORG|GT Org Stack|FullStop Org|FullDraw Org|StakDraw Org|D.Bar Org 1|D.Bar Org 2|D.Bar Org 3|Rhythm'n'B|R&B Organ 1|R&B Organ 2|SuperDist Ld|Smoky Organ|Soap Opera|Crummy Organ|Chapel Organ|Cathedral|Pipe Organ 1|Pipe Organ 2|Squeeze Me!|J-Harm|Blues harp|Jazz Scat|Syn Opera|Vox Pad|Gospel Oohs|Morning Star|Paradise|Organ 1|Trem. Organ|60's Organ 1|70's E.Organ|Organ 2|Chorus Or.2|Perc. Organ|Organ 3|Church Org.1|Church Org.2|Church Org.3|Reed Organ|Puff Organ|Accordion Fr|Accordion It|Harmonica|Bandoneon",
  Strings: "String Ens|Staccato|Pizzicato|Super SynStr|JP Strings|Syn Strings|Strings Pad|Stringship|Sahara Str|Chamber Str|Marcato|Full Strings|Oct Strings|Biggie Bows|Str Stacc mp|Orch Pizz|BrightViolin|Bright Cello|Clustered!?!|Movie Scene|Tronic Str|Symphonika|Cheezy Movie|StepPitShift|NuSoundtrack|Reso Pad|Slow Saw Str|Summer Pad|Frends Pad|Borealis|Violin|Slow Violin|Viola|Cello|Contrabass|Tremolo Str|PizzicatoStr|Strings|Orchestra|60s Strings|Slow Strings|Syn.Strings1|Syn.Strings3|Syn.Strings2|Choir Aahs|Chorus Aahs|Voice Oohs|Humming|SynVox|Analog Voice|Fiddle|OrchestraHit|Bass Hit|6th Hit|Euro Hit",
  Brass: "BreakOut Brs|DetuneSawBrs|J-Pop Brass|JUNO-106 Brs|Wide Syn Brs|80s Brass|Dual Saw Brs|Poly Brass|BreakOut Key|Brass & Sax|BrassPartOut|Ambi Tp|Harmon Mute|Soft Tb|Spit Flugel|JP8000 Brass|J-Brass|Super Saw|SoftSynBrass|Windy Synth|Silky JP|Cheesy Brass|Stacked Brs|Horny Sax|XP TnrBrethy|Ethnic Lead|Lochscape|Trumpet|Dark Trumpet|Trombone|Trombone 2|Bright Tb|Tuba|MutedTrumpet|MuteTrumpet2|French Horns|Fr.Horn 2|Brass 1|Brass 2|Synth Brass1|Pro Brass|Oct SynBrass|Jump Brass|Synth Brass2|SynBrass sfz|Velo Brass 1|Soprano Sax|Alto Sax|Tenor Sax|Baritone Sax|Oboe|English Horn|Bassoon|Clarinet|Piccolo|Flute|Recorder|Pan Flute|Bottle Blow|Shakuhachi|Whistle|Ocarina|Bagpipe|Shanai",
  Drum: "HipHop Kit|R&B Kit|Pop Kit 1|Pop Kit 2|Rock Kit|Dance Kit 1|Dance Kit 2|Dance Kit 3|Dance Kit 4|Brush Jz Kit|GM2 STANDARD|GM2 ROOM|GM2 POWER|GM2 ELECTRIC|GM2 ANALOG|GM2 JAZZ|GM2 BRUSH|GM2 ORCHSTRA|GM2 SFX|Timpani|Agogo|Steel Drums|Woodblock|Castanets|Taiko|Concert BD|Melo. Tom 1|Melo. Tom 2|Synth Drum|808 Tom|Elec Perc|Reverse Cym.",
  Bass: "Saw&MG Bass1|Mini Like!|Moogy Bass|SH Sawtooth|Foundation|Return2Base!|Chorus Bass|A Big Pick|Ulti Ac Bass|Big Mini 1|Big Mini 2|Bs TB|SH-101 Bs|SH-2 Bs|JUNO-106 Bs|Garage Bass|Low Bass|Downright Bs|Cmp'd Fng Bs|FingerMaster|Finger Bs|RichFretless|Fat RubberBs|JUNO Acid Bs|Oil Can Bass|Big Mini 3|Moogy Bass 2|JUNO Reso|Alpha SynBs2|SH Square|MC-404 Bass|Electro Rubb|DCO Bass|Saw&MG Bass2|Not a Bass|Punch MG 1|MKS-50 SynBs|Kickin' Bass|OilDrum Bass|Dust Bass|Glide-iator|Acid Punch|MC-TB Bass|Acdg Bass|Unplug it!|S&H Bass|Destroyed Bs|Muffled MG|Intrusive Bs|TransistorBs|Acoustic Bs.|Fingered Bs.|Finger Slap|Picked Bass|Fretless Bs.|Slap Bass 1|Slap Bass 2|Synth Bass 1|SynthBass101|Acid Bass|Clavi Bass|Hammer|Synth Bass 2|Beef FM Bass|RubberBass 2|Attack Pulse",
  Synths: "Saw Lead|Jump Poly|JP OctAttack|Gwyo Press|Spooky Lead|GR Lead|Anadroid|Octa Juice|Saw Keystep|Synth Key|Pure Square|Sqr-Seqence|forSequence|Synthi Fizz|Legato Saw|Digitaless|Dance Saws|Houze Clavi|Hot Coffee|Digi-vox Syn|Wind Syn Ld|JUNO Lead|Octa Sync|DC Triangle|Griggley|Dual Profs|Clean?|Syn Lead 1|Syn Lead 2|Destroyed Ld|Sync Ld|Vintagolizer|Tri Lead|Sine Lead|Sqr Lead|Evangelized|Stacc Heaven|Oct Unison|Tempest|HPF Sweep|BPF Saw|Tekno Gargle|Dance floor|Nu Trance X|AllinOneRiff|YZ Again|LoFiSequence|Strobe|Rhythmic 5th|Step Trance|Jazzy Arps|Echo Echo|Keep going|Square Wave|MG Square|2600 Sine|Saw Wave|OB2 Saw|Doctor Solo|Natural Lead|SequencedSaw|Syn.Calliope|Chiffer Lead|Charang|Wire Lead|Solo Vox|5th Saw Wave|Bass & Lead|Delayed Lead|Fantasia|Warm Pad|Sine Pad|Polysynth|Space Voice|Itopia|Bowed Glass|Metal Pad|Halo Pad|Sweep Pad|Ice Rain|Soundtrack|Crystal|Syn Mallet|Brightness",
  'FX/Guitar': "Morpher|Alpha Said..|Try This!|C64 Lead|Synchro Lead|TB Booster|Mini Growl|DoubleBubble|Periscope|MelodicDrums|Acid Lead|Shroomy|Lazer Points|Hot Sync|CerealKiller|Dance Steam|Philly Hit|Good Old Hit|2ble Action|In da Cave|Fairy's Song|New Planetz|Seq Saw|Repertition|Technotribe|Crunch Twin|Hurtling Gtr|Wet Nyln Gtr|SoftNyln Gtr|So good !|DynoJazz Gtr|Clean Gtr|Funk Gtr|Nice Oct Gtr|Crimson Gtr|Plugged!!|Chunk Atk|Power Chord|Sitar on C|Elec Sitar|Pat is away|Nice Kalimba|Harpiness|Monsoon|Bend Koto|Wired Synth|4DaCommonMan|Orgaenia|Sleeper|Nylon-str.Gt|Ukulele|Nylon Gt.o|Nylon Gt.2|Steel-str.Gt|12-str.Gt|Mandolin|Steel + Body|Jazz Gt.|Pedal Steel|Clean Gt.|Chorus Gt.|Mid Tone GTR|Muted Gt.|Funk Pop|Funk Gt.2|Jazz Man|Overdrive Gt|Guitar Pinch|DistortionGt|Feedback Gt.|Dist Rtm GTR|Gt.Harmonics|Gt. Feedback|Santur|Atmosphere|Harp|Yang Qin|Goblin|Sitar|Sitar 2|Banjo|Shamisen|Koto|Taisho Koto|Kalimba|Gt.FretNoise|Gt.Cut Noise|String Slap|Breath Noise|Fl.Key Click|Seashore|Rain|Thunder|Wind|Stream|Bubble|Bird|Dog|Horse-Gallop|Bird 2|Telephone 1|Telephone 2|DoorCreaking|Door|Scratch|Wind Chimes|Helicopter|Car-Engine|Car-Stop|Car-Pass|Car-Crash|Siren|Train|Jetplane|Starship|Burst Noise|Applause|Laughing|Screaming|Punch|Heart Beat|Footsteps|Gun Shot|Machine Gun|Lasergun|Explosion",
};

export interface ButtonSound {
  id: string;
  name: string;
  sound: Sound | undefined;
}

const simplify = (name: string) => name.toLowerCase().replace(/^88/, '').replace(/[^a-z0-9+&]/g, '');

// Names that differ from the sound list, with the number a GO:KEYS announced for them.
const ANNOUNCED: Record<string, Patch> = {
  'Synths:1': { msb: 87, lsb: 68, pc: 55 },
  'Synths:6': { msb: 87, lsb: 68, pc: 47 },
};

function indexBy(key: (name: string) => string) {
  const index = new Map<string, Sound>();
  for (const sound of SOUNDS) if (!index.has(key(sound.name))) index.set(key(sound.name), sound);
  return index;
}

const byExactName = indexBy((name) => name.toLowerCase());
const byName = indexBy(simplify);
const match = (name: string) => byExactName.get(name.toLowerCase()) ?? byName.get(simplify(name));

export const BUTTONS: Record<string, ButtonSound[]> = Object.fromEntries(
  Object.entries(LISTS).map(([group, list]) => [
    group,
    list.split('|').map((name, index) => {
      const id = `${group}:${index + 1}`;
      return { id, name, sound: ANNOUNCED[id] ? findSound(SOUNDS, ANNOUNCED[id]) : match(name) };
    }),
  ]),
);
