import { articleColor, nounColor } from '../../lib/text'

/** "der Hund" with the article (and, if chosen in Settings, the noun) in its gender colour. */
export function GenderWord({ article, german }: { article?: string | null; german: string }) {
  if (!article) return <>{german}</>
  return (
    <>
      <span className={articleColor[article]}>{article}</span> <span className={nounColor[article]}>{german}</span>
    </>
  )
}
