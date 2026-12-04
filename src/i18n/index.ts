export interface LocaleSummary {
  code: string;
  name: string;
}

type TranslationEntry = string | Record<string, string>;
type RawCatalog = Record<string, TranslationEntry | { name?: string } | unknown>;

const RAW_MODULES = import.meta.glob('./locales/*.json', {
  eager: true,
  import: 'default',
}) as Record<string, RawCatalog>;

const WORKBENCH_DEFAULTS: Record<string, Record<string, string>> = {
  es: {
    Library: 'Biblioteca',
    Sheets: 'Hojas',
    Inspector: 'Inspector',
    'Concentration Mode': 'Modo Concentración',
    'Search Library': 'Buscar en Biblioteca',
    'Smart Filters': 'Filtros Inteligentes',
    'All Sheets': 'Todas las hojas',
    'Modified Today': 'Modificadas hoy',
    'Saved Clippings': 'Recortes guardados',
    'Card Board': 'Tablero de tarjetas',
    'Continuous View': 'Vista continua',
    'Saved Versions': 'Versiones guardadas',
    Trash: 'Papelera',
    Light: 'Claro',
    Paper: 'Papel',
    Night: 'Noche',
    'Toggle Library': 'Alternar Biblioteca',
    'Toggle Sheet List': 'Alternar Lista de Hojas',
    'Toggle Inspector': 'Alternar Inspector',
    'Toggle Concentration Mode': 'Alternar Modo Concentración',
    'Command Palette': 'Paleta de Comandos',
    'Type a command or search…': 'Escribe un comando o busca…',
    'No matching commands': 'Sin comandos coincidentes',
    'Could not save preferences to disk': 'No se pudieron guardar las preferencias en disco',
    'Could not save preferences to disk — permission denied':
      'No se pudieron guardar las preferencias en disco: permiso denegado',
    'Goal Progress': 'Progreso de Meta',
    Words: 'Palabras',
    Characters: 'Caracteres',
    'Local Library': 'Biblioteca Local',
    'Untitled Sheet': 'Hoja sin título',
    'Stage 0 Workbench Ready': 'Estudio listo para manuscritos locales',
    'Minimize window': 'Minimizar ventana',
    'Maximize or restore window': 'Maximizar o restaurar ventana',
    'Close window': 'Cerrar ventana',
    'Open Folder…': 'Abrir carpeta…',
    'New Folder': 'Nueva carpeta',
    'Hide empty folders': 'Ocultar carpetas vacías',
    'Show empty folders': 'Mostrar carpetas vacías',
    'Direct sheets / Total including subfolders': 'Hojas directas / Total incluyendo subcarpetas',
    'Expand folder': 'Expandir carpeta',
    'Collapse folder': 'Contraer carpeta',
    'Include subfolders': 'Incluir subcarpetas',
    'New Sheet': 'Nueva hoja',
    Rename: 'Renombrar',
    'Move to Trash': 'Mover a la papelera',
    'Select a folder from your computer to begin writing':
      'Elige cualquier carpeta con archivos Markdown de tu equipo para comenzar',
    'No sheets in this folder': 'No hay hojas en esta carpeta',
    'This file is stored in the cloud and not yet downloaded locally':
      'Este archivo está en la nube y aún no se ha descargado localmente',
    'YAML metadata header is malformed — file preserved intact':
      'La cabecera YAML tiene errores de formato; el archivo se conserva intacto',
    'An item with that name already exists': 'Ya existe un elemento con ese nombre',
    'Could not move item to Trash — original file was preserved intact':
      'No se pudo mover a la papelera; el archivo original permanece intacto',
    'Requested file or folder was not found': 'No se encontró el archivo o carpeta solicitado',
    Keywords: 'Etiquetas',
    Status: 'Estado',
    Folders: 'Carpetas',
    'Quick Export': 'Exportación Rápida',
    'Current Sheet': 'Hoja actual',
    Group: 'Grupo',
    'Editorial Style': 'Estilo editorial',
    'Paper Size': 'Tamaño de papel',
    Orientation: 'Orientación',
    Portrait: 'Vertical',
    Landscape: 'Horizontal',
    'Save File…': 'Guardar archivo…',
    Copy: 'Copiar',
    'Copied to clipboard': 'Copiado al portapapeles',
    'Exported successfully': 'Exportado correctamente',
    'Saved to': 'Guardado en',
    'Clean Markdown': 'Markdown limpio',
    Text: 'Texto plano',
    'Export preview failed': 'No se pudo generar la previsualización de exportación',
    'Combines your selected sheets into a single clean Markdown file, stripping YAML frontmatter and private %%comments%%.':
      'Une las hojas seleccionadas en un único Markdown limpio, eliminando cabeceras YAML y comentarios privados %%...%%.',
    'Check Spelling': 'Revisar ortografía',
    'Checking spelling…': 'Revisando ortografía…',
    'No spelling issues found': 'Sin errores ortográficos',
    Ignore: 'Ignorar',
    'Learn word': 'Aprender palabra',
    'Added to dictionary': 'Añadida al diccionario',
    Bookshelf: 'Estantería',
    Session: 'Sesión',
    'Open Bookshelf': 'Abrir Estantería',
    'Sessions start clean for privacy. Choose which folders to add to this session or open solo.':
      'Las sesiones inician limpias por privacidad. Elige qué carpetas añadir a esta sesión o abre una en solitario.',
    'In this session': 'En esta sesión',
    'Recent folders': 'Recientes',
    'In session': 'En sesión',
    'Add to this session': 'Añadir a esta sesión',
    'Open solo': 'Abrir en solitario',
    'Release from session': 'Soltar de la sesión',
    'Remove from history': 'Quitar del historial',
    'Removed from history — files on disk remain untouched':
      'Quitado del historial; los archivos en disco siguen intactos',
    'Release the folder from this session before removing it from history':
      'Suelta primero la carpeta de esta sesión para quitarla del historial',
    'Folder already mounted in this session': 'Esta carpeta ya está añadida a la sesión',
    'Overlaps with a folder already mounted in this session':
      'Se solapa con una carpeta ya montada en esta sesión',
    'Could not save pending changes — folder remains active in session':
      'No se pudieron guardar los cambios pendientes; la carpeta permanece abierta en la sesión',
    'Cannot move sheets between different mounted folders':
      'No se pueden mover hojas entre distintos directorios montados',
    'Add Folder to Session…': 'Añadir carpeta a esta sesión…',
    'No folders mounted in this session yet': 'Aún no hay carpetas añadidas en esta sesión',
    'No recent folders yet. Add a folder to this session or import a NEO library.':
      'Aún no hay carpetas recientes. Añade una carpeta a esta sesión o importa una biblioteca NEO.',
    'Backup Now (.zip)': 'Respaldar ahora (.zip)',
    'Backup created': 'Respaldo creado',
    'Daily backup is off for this folder':
      'El respaldo diario está desactivado para esta carpeta',
    'Enable daily backup': 'Activar respaldo diario',
    'Import NEO Library…': 'Importar biblioteca NEO…',
    'Import Manuscripts…': 'Importar manuscritos…',
    'NEO library migrated': 'Biblioteca NEO migrada',
    'Imported sheets': 'Hojas importadas',
    'Editor Zoom In': 'Aumentar texto del editor',
    'Editor Zoom Out': 'Reducir texto del editor',
    'Interface Zoom In': 'Aumentar interfaz',
    'Interface Zoom Out': 'Reducir interfaz',
  },
  fr: {
    Library: 'Bibliothèque',
    Sheets: 'Feuilles',
    Inspector: 'Inspecteur',
    'Concentration Mode': 'Mode Concentration',
    'Search Library': 'Rechercher dans la bibliothèque',
    'Smart Filters': 'Filtres intelligents',
    'All Sheets': 'Toutes les feuilles',
    'Modified Today': "Modifiées aujourd'hui",
    Light: 'Clair',
    Paper: 'Papier',
    Night: 'Nuit',
    'Toggle Library': 'Afficher/masquer la bibliothèque',
    'Toggle Sheet List': 'Afficher/masquer les feuilles',
    'Toggle Inspector': "Afficher/masquer l'inspecteur",
    'Toggle Concentration Mode': 'Activer/désactiver le mode concentration',
    'Command Palette': 'Palette de commandes',
    'Type a command or search…': 'Tapez une commande ou recherchez…',
    'No matching commands': 'Aucune commande correspondante',
    'Could not save preferences to disk':
      "Impossible d'enregistrer les préférences sur le disque",
    'Could not save preferences to disk — permission denied':
      "Impossible d'enregistrer les préférences : accès refusé",
    'Goal Progress': "Progression de l'objectif",
    Words: 'Mots',
    Characters: 'Caractères',
    'Local Library': 'Bibliothèque locale',
    'Untitled Sheet': 'Feuille sans titre',
    'Stage 0 Workbench Ready': 'Atelier prêt pour vos manuscrits locaux',
    'Minimize window': 'Réduire la fenêtre',
    'Maximize or restore window': 'Agrandir ou restaurer la fenêtre',
    'Close window': 'Fermer la fenêtre',
  },
  de: {
    Library: 'Bibliothek',
    Sheets: 'Blätter',
    Inspector: 'Inspektor',
    'Concentration Mode': 'Konzentrationsmodus',
    Light: 'Hell',
    Paper: 'Papier',
    Night: 'Nacht',
  },
  pt: {
    Library: 'Biblioteca',
    Sheets: 'Folhas',
    Inspector: 'Inspetor',
    'Concentration Mode': 'Modo Concentração',
    Light: 'Claro',
    Paper: 'Papel',
    Night: 'Noite',
  },
};

const CATALOGS = new Map<string, RawCatalog>();

for (const [path, content] of Object.entries(RAW_MODULES)) {
  const match = path.match(/\/([a-zA-Z0-9-]+)\.json$/);
  if (!match) continue;
  const code = match[1];
  if (code.startsWith('_')) continue;
  CATALOGS.set(code, content);
}

let activeLocale = 'en';
let activeDict: Record<string, TranslationEntry> = {};
let englishBase: Record<string, TranslationEntry> = extractEntries(CATALOGS.get('en'));
let pluralRules = safePluralRules('en');
let numberFormat = safeNumberFormat('en');

function safePluralRules(code: string): Intl.PluralRules {
  try {
    return new Intl.PluralRules(code);
  } catch {
    return new Intl.PluralRules('en');
  }
}

function safeNumberFormat(code: string): Intl.NumberFormat {
  try {
    return new Intl.NumberFormat(code);
  } catch {
    return new Intl.NumberFormat('en');
  }
}

function extractEntries(raw?: RawCatalog): Record<string, TranslationEntry> {
  if (!raw) return {};
  const out: Record<string, TranslationEntry> = {};
  for (const [key, val] of Object.entries(raw)) {
    if (key === '_meta') continue;
    if (typeof val === 'string' || (val && typeof val === 'object')) {
      out[key] = val as TranslationEntry;
    }
  }
  return out;
}

export function getSupportedLocales(): LocaleSummary[] {
  const list: LocaleSummary[] = [];
  for (const [code, catalog] of CATALOGS.entries()) {
    const meta = catalog._meta as { name?: string } | undefined;
    list.push({
      code,
      name: meta?.name?.trim() || code,
    });
  }
  return list.sort((a, b) => a.name.localeCompare(b.name));
}

export function resolveLocaleCode(requested: string): string {
  const normalized = (requested || 'en').trim().replace(/_/g, '-');
  for (const key of CATALOGS.keys()) {
    if (key.toLowerCase() === normalized.toLowerCase()) {
      return key;
    }
  }
  const base = normalized.split('-')[0];
  for (const key of CATALOGS.keys()) {
    if (key.toLowerCase() === base.toLowerCase()) {
      return key;
    }
  }
  return 'en';
}

function buildMergedDict(code: string): Record<string, TranslationEntry> {
  if (code === 'en') {
    return extractEntries(CATALOGS.get('en'));
  }
  const baseCode = code.split('-')[0];
  const merged: Record<string, TranslationEntry> = {};

  if (WORKBENCH_DEFAULTS[baseCode]) {
    Object.assign(merged, WORKBENCH_DEFAULTS[baseCode]);
  }
  if (baseCode !== code && CATALOGS.has(baseCode)) {
    Object.assign(merged, extractEntries(CATALOGS.get(baseCode)));
  }
  if (WORKBENCH_DEFAULTS[code]) {
    Object.assign(merged, WORKBENCH_DEFAULTS[code]);
  }
  if (CATALOGS.has(code)) {
    Object.assign(merged, extractEntries(CATALOGS.get(code)));
  }
  return merged;
}

export function setActiveLocale(code: string): string {
  const resolved = resolveLocaleCode(code);
  activeLocale = resolved;
  englishBase = extractEntries(CATALOGS.get('en'));
  activeDict = buildMergedDict(resolved);
  pluralRules = safePluralRules(resolved);
  numberFormat = safeNumberFormat(resolved);

  if (typeof document !== 'undefined') {
    document.documentElement.lang = resolved;
  }
  return resolved;
}

export function getActiveLocale(): string {
  return activeLocale;
}

function pickVariant(
  entry: TranslationEntry | undefined,
  rules: Intl.PluralRules,
  vars?: Record<string, string | number>,
): string | null {
  if (!entry) return null;
  if (typeof entry === 'string') {
    return entry.length > 0 ? entry : null;
  }
  const count = vars && typeof vars.n === 'number' ? vars.n : 0;
  const category = rules.select(count);
  return entry[category] ?? entry.other ?? null;
}

function interpolate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, token: string) => {
    if (!(token in vars)) return match;
    const val = vars[token];
    return typeof val === 'number' ? numberFormat.format(val) : String(val);
  });
}

export function t(key: string, vars?: Record<string, string | number>): string {
  let resolved = pickVariant(activeDict[key], pluralRules, vars);
  if (resolved === null) {
    const enRules = activeLocale === 'en' ? pluralRules : safePluralRules('en');
    resolved = pickVariant(englishBase[key], enRules, vars);
  }
  return interpolate(resolved ?? key, vars);
}

export function formatNumber(value: number): string {
  return numberFormat.format(value);
}

setActiveLocale('en');
