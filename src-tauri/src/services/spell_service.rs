use std::collections::{HashMap, HashSet};
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::{Arc, RwLock};

use tempfile::NamedTempFile;

use crate::error::AppError;
use crate::models::stage6::{SpellCheckResult, SpellIssue, SpellLanguageInfo};

const BUILTIN_EN_AFF: &str = r#"SET UTF-8
TRY esianrtolcdugmphbyfvkwzESIANRTOLCDUGMPHBYFVKWZ'
SFX S Y 2
SFX S 0 s [^sxzhy]
SFX S 0 es [sxzh]
SFX D Y 2
SFX D 0 d e
SFX D 0 ed [^e]
SFX G Y 2
SFX G e ing e
SFX G 0 ing [^e]
"#;

const BUILTIN_EN_DIC: &str = r#"180
a
about
after
again
all
also
always
am
an
and
another
any
are
around
as
at
author/S
back
be
because
been
before
begin
being
between
book/S
both
but
by
call/SDG
can
chapter/S
character/S
check/SDG
city
clean/SDG
close/SDG
cloud/S
cold
come
could
dark
day/S
desk/S
did
do
document/S
does
door/S
down
draft/S
each
edit/SDG
editor/S
end/SDG
even
every
example/S
export/SDG
eye/S
file/S
find
first
folder/S
for
form/S
from
get
give
go
good
great
group/S
hand/S
had
has
have
he
head/S
hello
her
here
him
his
home
house/S
how
i
if
in
into
is
it
its
just
keep
know
language/S
last
late
leave
left
letter/S
library
life
light/S
like
line/S
list/S
little
local
long
look/SDG
made
make
man
manuscript/S
many
markdown
may
me
more
morning
most
move/SDG
much
must
my
name/S
never
new
next
night/S
no
not
note/S
notebook/S
now
of
off
old
on
one
only
open/SDG
or
order/S
other
our
out
over
page/S
paper/S
paragraph/S
part/S
people
place/S
plan/S
platform/S
point/S
project/S
rain/SDG
read
reader/S
real
revision/S
right
room/S
said
same
save/SDG
say
scene/S
see
sentence/S
she
sheet/S
should
show/SDG
side/S
silver
simple
since
small
so
some
sound/SDG
spell/SDG
start/SDG
station/S
still
story
style/S
such
system/S
take
tell
text/S
than
that
the
their
them
then
there
these
they
thing/S
think
this
those
through
time/S
title/S
to
today
too
train/S
two
under
up
us
use/SDG
very
voice/S
want/SDG
was
water
way/S
we
well
were
what
when
where
which
while
who
will
window/S
with
without
word/S
work/SDG
world/S
would
write
writer/S
writing
written
year/S
you
your
"#;

const BUILTIN_ES_AFF: &str = r#"SET UTF-8
TRY eaosrnidlctumpbgvyqhfzjñáéíóúüEAOSRNIDLCTUMPBGVYQHFZJÑÁÉÍÓÚÜ
SFX S Y 2
SFX S 0 s [aeiouáéíóú]
SFX S 0 es [^aeiouáéíóú]
"#;

const BUILTIN_ES_DIC: &str = r#"185
a
abierto
abrir
académico/S
agua
ahora
al
algo
alguien
allí
alto
antes
año/S
archivo/S
artículo/S
así
aunque
autor/S
aventura/S
bajo
biblioteca/S
bien
borrador/S
bueno
cada
camino/S
capítulo/S
carpeta/S
casa/S
casi
cita/S
ciudad/S
claro
clio
código/S
como
cómo
con
conflicto/S
contra
copia/S
corrección
correo/S
cosa/S
crear
cuando
cuándo
cuatro
cuenta/S
cuerpo/S
curso/S
dar
de
debe
decir
del
desde
después
día/S
diario/S
diccionario/S
diferente/S
disco/S
documento/S
donde
dónde
dos
durante
editorial/S
editor/S
ejemplo/S
el
él
ella
ellos
en
encima
encontrar
ensayo/S
entre
época/S
era
es
esa
ese
eso
espacio/S
español
esta
está
estación
estado/S
estar
este
esto
estos
estudio/S
exportación
exportar
falta/S
fecha/S
ficción
final/S
forma/S
frase/S
fue
fuera
fuerte/S
general/S
gran
grande/S
grupo/S
guardar
había
hablar
hace
hacer
hacia
hasta
hay
hecho/S
historia/S
hoja/S
hola
hombre/S
hora/S
hoy
idea/S
idioma/S
imagen
importar
índice/S
informe/S
inicio
inspector
ir
junto
la
largo
las
lector/S
lectura/S
leer
letra/S
libro/S
línea/S
lista/S
lluvia
local/S
lo
los
lugar/S
luz
mano/S
manuscrito/S
markdown
más
mayor
me
mejor
menos
mesa/S
meta/S
mi
mientras
mismo
modo/S
momento/S
mucho/S
mujer/S
mundo/S
muy
nada
nadie
negro
ni
ningún
no
noche/S
nombre/S
nos
nosotros
nota/S
novela/S
nuestro/S
nueva/S
nuevo/S
número/S
nunca
o
obra/S
ojo/S
orden
ortografía
otra/S
otro/S
página/S
país
palabra/S
panel/S
papel/S
para
parece
párrafo/S
parte/S
pasado
pasar
paso/S
pequeño/S
pero
persona/S
personaje/S
poco/S
poder
poner
por
porque
posible
primero
proyecto/S
prueba/S
puede
puerta/S
punto/S
que
qué
quedar
querer
quien
quién
real/S
recorte/S
redacción
referencia/S
regla/S
respaldo/S
revisión
saber
salir
se
sea
sección
según
segundo
seguro
seis
semana/S
ser
serie/S
si
sí
sido
siempre
siete
siguiente/S
sin
sino
sistema/S
sitio/S
sobre
solo
sólo
son
su
suelo
sus
tal
también
tan
tanto
tarde
tema/S
tener
tesis
texto/S
tiempo/S
tiene
tierra
tipo/S
título/S
toda/S
todo/S
tomar
trabajo/S
tras
tren/S
tres
tu
tú
último/S
un
una
uno
unos
usar
usuario/S
va
valor/S
varios
veces
ver
verdad
versión
vez
vida/S
viejo/S
vista/S
volver
voz
y
ya
yo
"#;

struct CachedDictionary {
    dict: Arc<spellbook::Dictionary>,
    source: String,
}

pub struct SpellService {
    config_dir: PathBuf,
    resources_dir: PathBuf,
    cache: RwLock<HashMap<String, CachedDictionary>>,
    personal_words: RwLock<Option<HashSet<String>>>,
}

impl SpellService {
    pub fn new(config_dir: impl Into<PathBuf>, resources_dir: impl Into<PathBuf>) -> Self {
        Self {
            config_dir: config_dir.into(),
            resources_dir: resources_dir.into(),
            cache: RwLock::new(HashMap::new()),
            personal_words: RwLock::new(None),
        }
    }

    pub fn loaded_dictionary_count(&self) -> usize {
        self.cache.read().map(|g| g.len()).unwrap_or(0)
    }

    fn personal_dict_path(&self) -> PathBuf {
        self.config_dir.join("personal-dictionary.txt")
    }

    fn ensure_personal_words(&self) -> HashSet<String> {
        if let Ok(guard) = self.personal_words.read() {
            if let Some(ref set) = *guard {
                return set.clone();
            }
        }
        let mut loaded = HashSet::new();
        if let Ok(raw) = fs::read_to_string(self.personal_dict_path()) {
            for line in raw.lines() {
                let w = line.trim().to_lowercase();
                if !w.is_empty() {
                    loaded.insert(w);
                }
            }
        }
        if let Ok(mut guard) = self.personal_words.write() {
            *guard = Some(loaded.clone());
        }
        loaded
    }

    pub fn learn_word(&self, word: &str) -> Result<Vec<String>, AppError> {
        let trimmed = word.trim();
        if trimmed.is_empty() || trimmed.len() > 128 || trimmed.contains('\n') {
            return Err(AppError::invalid_path(
                "Invalid word for personal dictionary",
            ));
        }
        let normalized = trimmed.to_lowercase();
        let mut set = self.ensure_personal_words();
        set.insert(normalized);

        let mut sorted: Vec<String> = set.iter().cloned().collect();
        sorted.sort();

        fs::create_dir_all(&self.config_dir).map_err(|e| {
            AppError::atomic_write_failed(format!("Cannot create config directory: {e}"))
        })?;
        let mut tmp = NamedTempFile::new_in(&self.config_dir).map_err(|e| {
            AppError::atomic_write_failed(format!("Cannot create temp personal dictionary: {e}"))
        })?;
        let mut payload = sorted.join("\n");
        if !payload.is_empty() {
            payload.push('\n');
        }
        tmp.write_all(payload.as_bytes()).map_err(|e| {
            AppError::atomic_write_failed(format!("Failed writing personal dictionary: {e}"))
        })?;
        tmp.as_file().sync_all().map_err(|e| {
            AppError::atomic_write_failed(format!("Failed syncing personal dictionary: {e}"))
        })?;
        tmp.persist(self.personal_dict_path()).map_err(|e| {
            AppError::atomic_write_failed(format!(
                "Failed persisting personal dictionary: {}",
                e.error
            ))
        })?;

        if let Ok(mut guard) = self.personal_words.write() {
            *guard = Some(set);
        }
        Ok(sorted)
    }

    fn normalize_lang(raw: &str) -> String {
        let trimmed = raw.trim().replace('_', "-").to_lowercase();
        if trimmed.is_empty() {
            "en".to_string()
        } else {
            trimmed
        }
    }

    fn try_load_dir(dir: &Path, code: &str) -> Option<(String, String)> {
        let candidates = [
            (dir.join("index.aff"), dir.join("index.dic")),
            (
                dir.join(format!("{code}.aff")),
                dir.join(format!("{code}.dic")),
            ),
        ];
        for (aff_path, dic_path) in candidates {
            if aff_path.is_file() && dic_path.is_file() {
                if let (Ok(aff), Ok(dic)) =
                    (fs::read_to_string(&aff_path), fs::read_to_string(&dic_path))
                {
                    return Some((aff, dic));
                }
            }
        }
        None
    }

    fn load_dictionary(
        &self,
        raw_lang: &str,
    ) -> Result<(Arc<spellbook::Dictionary>, String, String), AppError> {
        let normalized = Self::normalize_lang(raw_lang);
        let base = normalized
            .split('-')
            .next()
            .unwrap_or(&normalized)
            .to_string();

        if let Ok(guard) = self.cache.read() {
            if let Some(hit) = guard.get(&normalized) {
                return Ok((Arc::clone(&hit.dict), hit.source.clone(), normalized));
            }
            if let Some(hit) = guard.get(&base) {
                return Ok((Arc::clone(&hit.dict), hit.source.clone(), base));
            }
        }

        let try_codes: Vec<&str> = if base != normalized {
            vec![normalized.as_str(), base.as_str()]
        } else {
            vec![normalized.as_str()]
        };

        let mut loaded: Option<(String, String, String, String)> = None;
        for code in &try_codes {
            let user_dir = self.config_dir.join("dictionaries").join(code);
            if let Some((aff, dic)) = Self::try_load_dir(&user_dir, code) {
                loaded = Some(((*code).to_string(), "user".to_string(), aff, dic));
                break;
            }
            let res_dir = self.resources_dir.join("dictionaries").join(code);
            if let Some((aff, dic)) = Self::try_load_dir(&res_dir, code) {
                loaded = Some(((*code).to_string(), "bundled".to_string(), aff, dic));
                break;
            }
        }

        if loaded.is_none() {
            match base.as_str() {
                "es" => {
                    loaded = Some((
                        "es".to_string(),
                        "builtin".to_string(),
                        BUILTIN_ES_AFF.to_string(),
                        BUILTIN_ES_DIC.to_string(),
                    ));
                }
                _ => {
                    loaded = Some((
                        "en".to_string(),
                        "builtin".to_string(),
                        BUILTIN_EN_AFF.to_string(),
                        BUILTIN_EN_DIC.to_string(),
                    ));
                }
            }
        }

        let (resolved_code, source, aff, dic) =
            loaded.ok_or_else(|| AppError::not_found("No spellcheck dictionary available"))?;
        let dict = match spellbook::Dictionary::new(&aff, &dic) {
            Ok(d) => d,
            Err(_) => {
                let sanitized = sanitize_hunspell_dic(&aff, &dic);
                spellbook::Dictionary::new(&aff, &sanitized).map_err(|e| {
                    AppError::internal(format!(
                        "Failed parsing Hunspell dictionary {resolved_code}: {e}"
                    ))
                })?
            }
        };
        let arc_dict = Arc::new(dict);

        if let Ok(mut guard) = self.cache.write() {
            guard.insert(
                resolved_code.clone(),
                CachedDictionary {
                    dict: Arc::clone(&arc_dict),
                    source: source.clone(),
                },
            );
        }

        Ok((arc_dict, source, resolved_code))
    }

    pub fn list_languages(&self) -> Vec<SpellLanguageInfo> {
        let mut by_code: HashMap<String, SpellLanguageInfo> = HashMap::new();
        by_code.insert(
            "en".to_string(),
            SpellLanguageInfo {
                code: "en".to_string(),
                label: "English".to_string(),
                source: "builtin".to_string(),
            },
        );
        by_code.insert(
            "es".to_string(),
            SpellLanguageInfo {
                code: "es".to_string(),
                label: "Español".to_string(),
                source: "builtin".to_string(),
            },
        );

        let scan_root =
            |root: &Path, source: &str, map: &mut HashMap<String, SpellLanguageInfo>| {
                if let Ok(entries) = fs::read_dir(root) {
                    for entry in entries.flatten() {
                        let path = entry.path();
                        if path.is_dir() {
                            if let Some(name) = entry.file_name().to_str() {
                                let code = Self::normalize_lang(name);
                                if Self::try_load_dir(&path, &code).is_some() {
                                    let label = match code.as_str() {
                                        "da" => "Dansk".to_string(),
                                        "hu" => "Magyar".to_string(),
                                        "uk" => "Українська".to_string(),
                                        "es" => "Español".to_string(),
                                        "en" => "English".to_string(),
                                        _ => code.to_uppercase(),
                                    };
                                    map.insert(
                                        code.clone(),
                                        SpellLanguageInfo {
                                            code,
                                            label,
                                            source: source.to_string(),
                                        },
                                    );
                                }
                            }
                        }
                    }
                }
            };

        scan_root(
            &self.resources_dir.join("dictionaries"),
            "bundled",
            &mut by_code,
        );
        scan_root(&self.config_dir.join("dictionaries"), "user", &mut by_code);

        let mut list: Vec<SpellLanguageInfo> = by_code.into_values().collect();
        list.sort_by(|a, b| a.code.cmp(&b.code));
        list
    }

    pub fn suggest(&self, word: &str, lang: &str) -> Result<Vec<String>, AppError> {
        let trimmed = word.trim();
        if trimmed.is_empty() {
            return Ok(Vec::new());
        }
        let (dict, _, _) = self.load_dictionary(lang)?;
        let mut raw = Vec::new();
        dict.suggest(trimmed, &mut raw);
        let mut unique = Vec::new();
        for s in raw {
            if !unique.contains(&s) {
                unique.push(s);
            }
            if unique.len() >= 6 {
                break;
            }
        }
        Ok(unique)
    }

    pub fn check_markdown(&self, markdown: &str, lang: &str) -> Result<SpellCheckResult, AppError> {
        let (dict, source, resolved_code) = self.load_dictionary(lang)?;
        let personal = self.ensure_personal_words();

        let tokens = tokenize_markdown_words(markdown);
        let mut issues = Vec::new();
        let mut suggestion_cache: HashMap<String, Vec<String>> = HashMap::new();

        for tok in tokens {
            if tok.word.chars().count() < 2 {
                continue;
            }
            if tok.word.chars().all(|c| !c.is_alphabetic()) {
                continue;
            }
            // Skip ALL-CAPS acronyms (PDF, HTML, EPUB, APA)
            if tok.word.chars().count() >= 2
                && tok
                    .word
                    .chars()
                    .all(|c| !c.is_lowercase() && c.is_alphabetic())
            {
                continue;
            }
            let lower = tok.word.to_lowercase();
            if personal.contains(&lower) {
                continue;
            }
            if dict.check(&tok.word) || dict.check(&lower) {
                continue;
            }

            let suggestions = suggestion_cache
                .entry(tok.word.clone())
                .or_insert_with(|| {
                    let mut raw = Vec::new();
                    dict.suggest(&tok.word, &mut raw);
                    let mut unique = Vec::new();
                    for s in raw {
                        if !unique.contains(&s) {
                            unique.push(s);
                        }
                        if unique.len() >= 5 {
                            break;
                        }
                    }
                    unique
                })
                .clone();

            issues.push(SpellIssue {
                word: tok.word,
                from_utf16: tok.from_utf16,
                to_utf16: tok.to_utf16,
                suggestions,
            });
        }

        Ok(SpellCheckResult {
            lang: resolved_code,
            dictionary_source: source,
            issues,
        })
    }
}

fn sanitize_hunspell_dic(aff: &str, dic: &str) -> String {
    let uses_num_flags = aff.lines().any(|l| {
        let mut parts = l.split_whitespace();
        parts.next() == Some("FLAG") && parts.next() == Some("num")
    });
    let mut lines: Vec<&str> = dic.lines().collect();
    if lines.is_empty() {
        return dic.to_string();
    }
    let header = lines.remove(0);
    let mut out = String::with_capacity(dic.len());
    out.push_str(header);
    out.push('\n');
    for line in lines {
        if uses_num_flags {
            if let Some((_, flags)) = line.split_once('/') {
                let flag_part = flags.split_whitespace().next().unwrap_or("");
                if !flag_part.is_empty()
                    && !flag_part
                        .split(',')
                        .all(|tok| !tok.is_empty() && tok.chars().all(|c| c.is_ascii_digit()))
                {
                    // Skip/escape malformed non-numeric flag line like `"A/S"`
                    out.push_str(&line.replace('/', "\\/"));
                    out.push('\n');
                    continue;
                }
            }
        }
        out.push_str(line);
        out.push('\n');
    }
    out
}

#[derive(Debug, Clone)]
struct WordToken {
    word: String,
    from_utf16: u32,
    to_utf16: u32,
}

fn is_word_char(ch: char) -> bool {
    ch.is_alphabetic()
}

fn is_internal_joiner(ch: char) -> bool {
    ch == '\'' || ch == '\u{2019}' || ch == '-'
}

fn tokenize_markdown_words(input: &str) -> Vec<WordToken> {
    let chars: Vec<(usize, char, u32)> = {
        let mut out = Vec::with_capacity(input.len());
        let mut u16_pos: u32 = 0;
        for (byte_idx, ch) in input.char_indices() {
            out.push((byte_idx, ch, u16_pos));
            u16_pos += ch.len_utf16() as u32;
        }
        out
    };
    let n = chars.len();
    let mut i = 0usize;
    let mut in_fence = false;
    let mut fence_char = '`';
    let mut at_line_start = true;
    let mut tokens = Vec::new();

    while i < n {
        let (byte_idx, ch, u16_pos) = chars[i];

        if ch == '\n' {
            at_line_start = true;
            i += 1;
            continue;
        }

        if at_line_start && (ch == ' ' || ch == '\t') {
            i += 1;
            continue;
        }

        // Detect fenced code blocks ``` or ~~~
        if at_line_start && (ch == '`' || ch == '~') {
            let mut count = 0;
            while i + count < n && chars[i + count].1 == ch {
                count += 1;
            }
            if count >= 3 {
                if !in_fence {
                    in_fence = true;
                    fence_char = ch;
                } else if fence_char == ch {
                    in_fence = false;
                }
                while i < n && chars[i].1 != '\n' {
                    i += 1;
                }
                continue;
            }
        }
        at_line_start = false;

        if in_fence {
            i += 1;
            continue;
        }

        // Skip inline code `...`
        if ch == '`' {
            i += 1;
            while i < n && chars[i].1 != '`' && chars[i].1 != '\n' {
                i += 1;
            }
            if i < n && chars[i].1 == '`' {
                i += 1;
            }
            continue;
        }

        // Skip Markdown XL comments %%...%%
        if ch == '%' && i + 1 < n && chars[i + 1].1 == '%' {
            i += 2;
            while i + 1 < n && !(chars[i].1 == '%' && chars[i + 1].1 == '%') {
                i += 1;
            }
            i = (i + 2).min(n);
            continue;
        }

        // Skip citations [@key] or [@a; @b]
        if ch == '[' && i + 1 < n && chars[i + 1].1 == '@' {
            i += 2;
            while i < n && chars[i].1 != ']' && chars[i].1 != '\n' {
                i += 1;
            }
            if i < n && chars[i].1 == ']' {
                i += 1;
            }
            continue;
        }

        // Skip Markdown link destination ](...)
        if ch == ']' && i + 1 < n && chars[i + 1].1 == '(' {
            i += 2;
            let mut depth = 1usize;
            while i < n && depth > 0 && chars[i].1 != '\n' {
                if chars[i].1 == '(' {
                    depth += 1;
                } else if chars[i].1 == ')' {
                    depth -= 1;
                }
                i += 1;
            }
            continue;
        }

        // Skip HTML tags <...>
        if ch == '<' {
            let mut j = i + 1;
            while j < n && chars[j].1 != '>' && chars[j].1 != '\n' {
                j += 1;
            }
            if j < n && chars[j].1 == '>' {
                i = j + 1;
                continue;
            }
        }

        // Skip URLs http://, https://, www.
        let rest = &input[byte_idx..];
        if rest.starts_with("http://") || rest.starts_with("https://") || rest.starts_with("www.") {
            while i < n && !chars[i].1.is_whitespace() && chars[i].1 != ')' && chars[i].1 != ']' {
                i += 1;
            }
            continue;
        }

        if is_word_char(ch) {
            let start_u16 = u16_pos;
            let mut end_idx = i;
            let mut word = String::new();
            while end_idx < n {
                let c = chars[end_idx].1;
                if is_word_char(c)
                    || (is_internal_joiner(c)
                        && end_idx + 1 < n
                        && is_word_char(chars[end_idx + 1].1))
                {
                    word.push(c);
                    end_idx += 1;
                } else {
                    break;
                }
            }

            // Skip email addresses like author@example.com
            if end_idx < n && chars[end_idx].1 == '@' {
                i = end_idx + 1;
                while i < n && !chars[i].1.is_whitespace() {
                    i += 1;
                }
                continue;
            }

            let last_char = chars[end_idx - 1];
            let end_u16 = last_char.2 + last_char.1.len_utf16() as u32;
            tokens.push(WordToken {
                word,
                from_utf16: start_u16,
                to_utf16: end_u16,
            });
            i = end_idx;
            continue;
        }

        i += 1;
    }

    tokens
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    #[test]
    fn spell_service_is_lazy_ignores_markdown_artifacts_and_learns_words_persistently() {
        let cfg = tempdir().expect("cfg");
        let res_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("resources");
        let svc = SpellService::new(cfg.path(), &res_dir);

        // Must stay lazy (0 dictionaries loaded before any explicit request)
        assert_eq!(svc.loaded_dictionary_count(), 0);

        let md = "# Capítulo\n\nTexto con palbra incorrecta, cita [@garcia2024], enlace [libro](https://example.org/typozz), código `errzz` y %%comentzz%%.\n\n```rust\nlet xzzz = 1;\n```\n";
        let res = svc.check_markdown(md, "es").expect("spell check");
        assert_eq!(svc.loaded_dictionary_count(), 1);
        assert_eq!(res.lang, "es");

        let flagged: Vec<&str> = res.issues.iter().map(|i| i.word.as_str()).collect();
        assert!(flagged.contains(&"palbra"), "must flag typo: {flagged:?}");
        assert!(!flagged.contains(&"garcia2024"));
        assert!(!flagged.contains(&"typozz"));
        assert!(!flagged.contains(&"errzz"));
        assert!(!flagged.contains(&"comentzz"));
        assert!(!flagged.contains(&"xzzz"));

        // Verify UTF-16 offset slices back to exact word
        let issue = res
            .issues
            .iter()
            .find(|i| i.word == "palbra")
            .expect("issue");
        let utf16: Vec<u16> = md.encode_utf16().collect();
        let sliced = String::from_utf16(&utf16[issue.from_utf16 as usize..issue.to_utf16 as usize])
            .expect("utf16 slice");
        assert_eq!(sliced, "palbra");
        assert!(
            !issue.suggestions.is_empty(),
            "must return suggestions for palbra"
        );

        // Learn word and confirm persistence across fresh service instance
        svc.learn_word("palbra").expect("learn");
        let svc2 = SpellService::new(cfg.path(), &res_dir);
        let res2 = svc2.check_markdown(md, "es").expect("re-check");
        assert!(
            !res2.issues.iter().any(|i| i.word == "palbra"),
            "learned word must not be flagged after reload"
        );

        // Bundled Hunspell dictionary from extracted neo/dictionaries (Danish) loads cleanly
        let da_res = svc2.check_markdown("Hej verden zzzqxx", "da").expect("da");
        assert_eq!(da_res.dictionary_source, "bundled");
        assert!(da_res.issues.iter().any(|i| i.word == "zzzqxx"));
    }
}
