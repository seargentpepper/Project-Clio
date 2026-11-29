use std::cmp::Ordering;
use std::collections::HashMap;
use std::fs;
use std::path::Path;

#[derive(Debug, PartialEq, Eq)]
enum NaturalChunk<'a> {
    Text(&'a str),
    Number(u128, usize),
}

fn next_chunk(s: &str) -> Option<(NaturalChunk<'_>, &str)> {
    let mut chars = s.char_indices().peekable();
    let (_, first) = chars.next()?;
    let is_digit = first.is_ascii_digit();

    let mut end = s.len();
    for (idx, ch) in chars {
        if ch.is_ascii_digit() != is_digit {
            end = idx;
            break;
        }
    }

    let head = &s[..end];
    let rest = &s[end..];
    if is_digit {
        let num = head.parse::<u128>().unwrap_or(u128::MAX);
        Some((NaturalChunk::Number(num, head.len()), rest))
    } else {
        Some((NaturalChunk::Text(head), rest))
    }
}

pub fn natural_cmp(a: &str, b: &str) -> Ordering {
    let mut rem_a = a;
    let mut rem_b = b;

    loop {
        match (next_chunk(rem_a), next_chunk(rem_b)) {
            (None, None) => return a.cmp(b),
            (None, Some(_)) => return Ordering::Less,
            (Some(_), None) => return Ordering::Greater,
            (Some((ca, na)), Some((cb, nb))) => {
                let ord = match (ca, cb) {
                    (NaturalChunk::Number(va, la), NaturalChunk::Number(vb, lb)) => {
                        va.cmp(&vb).then_with(|| la.cmp(&lb))
                    }
                    (NaturalChunk::Text(ta), NaturalChunk::Text(tb)) => {
                        ta.to_lowercase().cmp(&tb.to_lowercase())
                    }
                    (NaturalChunk::Number(_, _), NaturalChunk::Text(_)) => Ordering::Less,
                    (NaturalChunk::Text(_), NaturalChunk::Number(_, _)) => Ordering::Greater,
                };
                if ord != Ordering::Equal {
                    return ord;
                }
                rem_a = na;
                rem_b = nb;
            }
        }
    }
}

fn read_order_manifest(dir: &Path) -> Option<HashMap<String, usize>> {
    let path = dir.join(".order.json");
    if !path.is_file() {
        return None;
    }
    let bytes = fs::read(path).ok()?;
    let list: Vec<String> = serde_json::from_slice(&bytes).ok()?;
    let mut map = HashMap::with_capacity(list.len());
    for (idx, name) in list.into_iter().enumerate() {
        map.entry(name).or_insert(idx);
    }
    Some(map)
}

pub fn sort_entries_for_dir<T, F>(dir: &Path, items: &mut [T], name_of: F)
where
    F: Fn(&T) -> &str,
{
    if let Some(positions) = read_order_manifest(dir) {
        items.sort_by(|a, b| {
            let na = name_of(a);
            let nb = name_of(b);
            match (positions.get(na), positions.get(nb)) {
                (Some(pa), Some(pb)) => pa.cmp(pb),
                (Some(_), None) => Ordering::Less,
                (None, Some(_)) => Ordering::Greater,
                (None, None) => natural_cmp(na, nb),
            }
        });
    } else {
        items.sort_by(|a, b| natural_cmp(name_of(a), name_of(b)));
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    #[test]
    fn order_resolver_respects_order_json_and_uses_natural_sort_without_creating_files() {
        let clean_dir = tempdir().expect("tempdir");
        let mut names = vec![
            "cap-10.md".to_string(),
            "cap-2.md".to_string(),
            "cap-1.md".to_string(),
        ];
        sort_entries_for_dir(clean_dir.path(), &mut names, |s| s.as_str());
        assert_eq!(names, vec!["cap-1.md", "cap-2.md", "cap-10.md"]);
        assert!(
            !clean_dir.path().join(".order.json").exists(),
            ".order.json must NOT be created spontaneously"
        );

        let ordered_dir = tempdir().expect("tempdir");
        fs::write(
            ordered_dir.path().join(".order.json"),
            r#"["epilogo.md", "prologo.md"]"#,
        )
        .expect("write .order.json");

        let mut custom = vec![
            "cap-10.md".to_string(),
            "prologo.md".to_string(),
            "cap-2.md".to_string(),
            "epilogo.md".to_string(),
        ];
        sort_entries_for_dir(ordered_dir.path(), &mut custom, |s| s.as_str());
        assert_eq!(
            custom,
            vec!["epilogo.md", "prologo.md", "cap-2.md", "cap-10.md"]
        );
    }
}
