/**
 * Deko (Schnee, Konfetti) direkt auf den Buchstaben eines Schriftzugs mit Farbverlauf.
 *
 * Safari zeichnet einen Farbverlauf-Text (background-clip: text) nicht in positionierte
 * Kind-Elemente – die Buchstaben wären unsichtbar. Darum bleibt der Schriftzug selbst
 * unverändert, und darüber liegt eine unsichtbare Kopie mit gleichem Umbruch, deren
 * Wörter die Deko tragen. Der Schriftzug muss positioniert sein (relative).
 */
export function SeasonLetters({ lines, tracked = false }: { lines: string[][]; tracked?: boolean }) {
  const wordClass = `season-text relative ${tracked ? 'season-text-tracked' : ''}`;
  return (
    <span aria-hidden="true" className="season-letters pointer-events-none absolute inset-0 select-none">
      {lines.map((words, line) => (
        <span key={line}>
          {line > 0 && <br />}
          {words.map((word, i) => (
            <span key={i}>
              {i > 0 && ' '}
              <span className={wordClass}>{word}</span>
            </span>
          ))}
        </span>
      ))}
    </span>
  );
}
