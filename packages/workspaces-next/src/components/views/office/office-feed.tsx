import { useOfficeStore } from "./office-store";

// Lo que pasa: the last six status changes.
export const OfficeFeed = () => {
  const feed = useOfficeStore((state) => state.feed);
  return (
    <aside className="office-feed" aria-label="Lo que pasa">
      {feed.length ? (
        feed.map((entry) => (
          <div className="office-feed-item" key={entry.id}>
            <i style={{ background: entry.color }}></i>
            <span>
              <b>{entry.workspaceName}</b>
              {entry.text}
            </span>
          </div>
        ))
      ) : (
        <div className="office-feed-item is-quiet">
          <span>Todo tranquilo por ahora.</span>
        </div>
      )}
    </aside>
  );
};
