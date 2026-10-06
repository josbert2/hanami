import { LiveNoticeRow } from "@/components/notify/live-notice-row";
import { NotificationHost } from "@/components/notify/notification-host";
import { notify } from "@/components/notify/notify";
import { useLiveNotices } from "@/components/notify/use-live-notices";
import { Island } from "./island";
import { PinnedAsk } from "./pinned-ask";
import { TabFavicon } from "./tab-favicon";

const ComposerSinkProbe = () => {
  const { notices, keyedId } = useLiveNotices();
  return (
    <div className="composer-notices" id="harness-notices">
      {notices.map((notice) => (
        <LiveNoticeRow key={notice.renderKey} notice={notice} isKeyed={notice.id === keyedId} />
      ))}
    </div>
  );
};

Object.assign(window, { __harnessNotify: notify });

export const TestHarnessIsland = () => (
  <>
    <Island />
    <PinnedAsk />
    <NotificationHost />
    <TabFavicon />
    {localStorage.getItem("harness-sink") === "1" ? <ComposerSinkProbe /> : null}
  </>
);
