export const InterfaceTypeSample = () => (
  <div className="type-sample">
    {"Usa "}
    <span className="chip-sample is-skill">
      <svg viewBox="0 0 24 24" width="13" height="13">
        <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9Z"></path>
        <path d="m4 7.5 8 4.5 8-4.5M12 12v9"></path>
      </svg>
      Diseño frontend
    </span>
    {" para arreglar el test inestable en "}
    <span className="chip-sample is-file">
      <b className="file-badge is-ts">TS</b>
      surface.test.ts
    </span>
    {" y alinear el encabezado con "}
    <span className="chip-sample is-file">
      <svg className="file-react" viewBox="0 0 24 24" width="13" height="13">
        <circle cx="12" cy="12" r="2"></circle>
        <ellipse cx="12" cy="12" rx="10" ry="4"></ellipse>
        <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)"></ellipse>
        <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(120 12 12)"></ellipse>
      </svg>
      SettingsPanels.tsx
    </span>
    {" antes de subir."}
  </div>
);

export const ReadingSample = () => (
  <div className="reading-sample message-assistant">
    <p>
      {"La montaña no se conquista; se recorre con respeto. Al comienzo del sendero el aire todavía huele a tierra mojada, y uno avanza "}
      <strong>mirando solo el siguiente tramo</strong>, sin apuro.
    </p>
  </div>
);

export const DiffSample = () => (
  <div className="diff-card type-mono-sample">
    <div className="diff-card-head">
      <svg viewBox="0 0 24 24" width="14" height="14">
        <path d="m8 18-6-6 6-6M16 6l6 6-6 6"></path>
      </svg>
      <span className="diff-card-file">src/formatUser.ts</span>
      <span className="diff-card-stat">
        <span className="del">-1</span> <span className="add">+1</span>
      </span>
    </div>
    <div className="diff-card-body">
      <div className="diff-row is-ctx">
        <span className="diff-no">1</span>
        <span className="diff-no">1</span>
        <span className="diff-sign"></span>
        <span className="diff-code">
          <span className="tok-k">export function</span> <span className="tok-f">formatUser</span>
          {"(user: User) {"}
        </span>
      </div>
      <div className="diff-row is-del">
        <span className="diff-no">2</span>
        <span className="diff-no"></span>
        <span className="diff-sign">-</span>
        <span className="diff-code">
          {"  "}
          <span className="tok-k">return</span>
          {" user.name."}
          <span className="tok-f">toUpperCase</span>
          {"();"}
        </span>
      </div>
      <div className="diff-row is-add">
        <span className="diff-no"></span>
        <span className="diff-no">2</span>
        <span className="diff-sign">+</span>
        <span className="diff-code">
          {"  "}
          <span className="tok-k">return</span> <span className="tok-s">{"`${user.name} <${user.email}>`"}</span>
          {"; "}
          <span className="tok-c">{"// 0O 1lI"}</span>
        </span>
      </div>
      <div className="diff-row is-ctx">
        <span className="diff-no">3</span>
        <span className="diff-no">3</span>
        <span className="diff-sign"></span>
        <span className="diff-code">{"}"}</span>
      </div>
    </div>
  </div>
);

export const TerminalSample = () => (
  <pre className="terminal-sample">
    <span className="t-lime">VITE v7.1.1</span>
    {"  ready in "}
    <b>1.24s</b>
    {"\n\n  ➜  Local:   "}
    <u>http://127.0.0.1:5173/</u>
    {"\n\n  "}
    <span className="t-green">✓ 85 passed</span>
    {"   "}
    <span className="t-amber">△ 2 warnings</span>
    {"   "}
    <span className="t-red">× 0 failed</span>
  </pre>
);

// The composer at small scale, in the face picked for it (the .composer-sample shares the .composer font rule).
export const ComposerSample = () => (
  <div className="composer-sample" aria-hidden="true">
    <div className="composer-sample-text">Pídele algo a Mochi en Wasin... <span>( / comandos · @ archivos y apps )</span></div>
    <div className="composer-sample-bar">
      <span>Medio</span>
      <span className="is-on">Acceso completo</span>
      <span>Wasin</span>
      <span>Full</span>
      <span className="composer-sample-grow" />
      <span className="composer-sample-pct">11%</span>
      <span>Opus 5.5</span>
    </div>
  </div>
);
