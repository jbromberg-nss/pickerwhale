/*
 * Sample Groups for the preview renderer only — synthetic F1 drivers from
 * samples/classes-test.csv, with three Groups that exist to stress the display:
 * long topics, accented and apostrophed text, and an empty one.
 *
 * This used to be apps-script/Fixture.js, which ticket 017 deleted so that a failed
 * read can never render as somebody else's synthetic drivers. It lives here instead
 * because tools/render-page.js still needs something to draw, and nothing in this
 * directory is ever pushed to Apps Script.
 */

var PREVIEW_GROUPS = [
  {
    id: 1000001,
    kind: 'class',
    name: 'Grade 7A',
    /* Two Sessions, so the drawer list can be looked at without a spreadsheet.
       A Session is a frozen snapshot of Entries plus Pods (ticket 019). */
    sessions: [
      { name: 'Lab pairs, week 3', entries: ['Jenson Button','Vitaly Petrov','Nico Rosberg','Johnny Herbert'],
        pods: [['Jenson Button','Vitaly Petrov'],['Nico Rosberg','Johnny Herbert']], podBy: 'size', podN: 2 },
      { name: 'Reading groups', entries: ['Niki Lauda','Bruno Senna','Mike Hawthorn'], pods: [], podBy: 'count', podN: 4 }
    ],
    entries: ['Jenson Button','Vitaly Petrov','Nico Rosberg','Johnny Herbert','Bruno Senna',
      'Niki Lauda','Juan Pablo Montoya','Roberto Merhi','Jean-Pierre Beltoise','Eddie Cheever',
      'Vittorio Brambilla','Daniel Ricciardo','Ralf Schumacher','Jack Brabham','Louis Rosier',
      'Luca Badoer','Mike Hawthorn']
  },
  {
    id: 1000002,
    kind: 'class',
    name: 'Grade 8A',
    entries: ['Jacques Laffite','Peter Gethin','Brian Redman','Stefan Johansson','Enrique Bernoldi',
      'Stirling Moss','Alex Yoong','Allan McNish','Pierluigi Martini','Karun Chandhok',
      'Justin Wilson','Jacky Ickx','Heikki Kovalainen','Derek Warwick','Gilles Villeneuve',
      'Brian Henton','Martin Brundle','Michele Alboreto','Juan Manuel Fangio']
  },
  {
    id: 1000003,
    kind: 'class',
    name: 'Grade 5A',
    entries: ['Roberto Mieres','Pedro Diniz','Giancarlo Fisichella','Takuma Sato','Phil Hill',
      'Mick Schumacher','Gabriele Tarquini','Alain Prost','Jos Verstappen','José Froilán González',
      'Didier Pironi','Bruce McLaren','Jean Behra','Jean-Pierre Jarier','Bob Sweikert','Jan Lammers',
      'Jackie Stewart','Peter Revson','Keke Rosberg','José Carlos Pace','Alexander Albon',
      'Luigi Musso','Gastón Mazzacane','Louis Chiron']
  },
  {
    id: 1000004,
    kind: 'class',
    name: 'Grade 6A',
    entries: ['Rolf Stommelen','Antonio Giovinazzi','George Russell','Alexander Rossi','Nigel Mansell',
      'Marc Surer','André Lotterer','Max Chilton','Alan Jones','Howden Ganley','Lando Norris',
      'Carlos Reutemann','Dan Gurney','François Cevert','Slim Borgudd','Jolyon Palmer',
      'Patrick Tambay','Gianmaria Bruni','Brett Lunger','Chris Amon','Ayrton Senna',
      'Sebastian Vettel','Derek Daly','Cesare Perdisa']
  },
  {
    /* An Entry is a label, not a person — the wheel must not assume otherwise. One of these
       is a whole sentence, which is what the label floor and the truncation rule exist for. */
    id: 1000005,
    kind: 'custom',
    name: 'Topics',
    entries: ['Photosynthesis','The water cycle','Plate tectonics','Cell division',
      'Explain how energy moves through a food web, not just matter','Erosion','The rock cycle',
      'Osmosis']
  },
  {
    /* Accents, apostrophes, and several entries that collapse to the same "First L." label.
       The duplicate warning is meant to fire here. */
    id: 1000006,
    kind: 'class',
    name: 'Awkward text',
    entries: ["Jérôme d'Ambrosio",'José Froilán González','Jean-Pierre Jabouille',
      'Jean-Pierre Jarier','José Carlos Pace','René Arnoux','Esteban Gutiérrez','André Lotterer',
      'Jean-Pierre Beltoise','Sébastien Bourdais','Sébastien Buemi','Jean-Éric Vergne']
  },
  {
    /* Routine, not an error: a Class exists from the moment it is created, before a single
       Entry is typed into it. The wheel and the pod grid both have to say something sane. */
    id: 1000007,
    kind: 'class',
    name: 'Period 6',
    entries: []
  },
  {
    /* One Entry. Not a realistic Group — it is what the wheel looks like on the last
       pick of a Round, which is the case where the label sizing degenerated: a/2 is
       180 degrees, sin of that is zero, and the name rendered at the 9px floor. */
    id: 1000099,
    kind: "class",
    name: "Last one standing",
    entries: ["Jean-Pierre Beltoise"]
  }
];
