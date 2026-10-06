import type { CodeToken } from "./thread-types";

export const CodeTokens = ({ tokens }: { tokens: CodeToken[] }) => (
  <>
    {tokens.map((token, index) =>
      token.kind ? (
        <span key={index} className={`tok-${token.kind}`}>
          {token.text}
        </span>
      ) : (
        token.text
      ),
    )}
  </>
);
