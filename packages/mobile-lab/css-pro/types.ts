export interface CssDeclaration {
  property: string;
  value: string;
}

export interface CssMatchedRule {
  selector: string;
  media: string | null;
  source: string;
  declarations: Array<CssDeclaration>;
}

export interface EditScope {
  media: string | null;
  state: string | null;
}

export interface CssProSnapshot {
  nodeId: number;
  description: string;
  computed: Record<string, string>;
  longhands: Record<string, string>;
  declarations: Array<CssDeclaration>;
  matchedRules: Array<CssMatchedRule>;
  mediaConditions: Array<string>;
  activeMediaConditions: Array<string>;
  box: { left: number; top: number; width: number; height: number };
  lengthContext: {
    parentWidth: number;
    parentHeight: number;
    parentFontSize: number;
    fontSize: number;
    rootFontSize: number;
    viewportWidth: number;
    viewportHeight: number;
  };
  inheritedBackground: { nodeId: number | null; label: string; backgroundColor: string; backgroundImage: string } | null;
  changeCount: number;
  elementChangeCount: number;
  editsCss: string;
  elementEditsCss: string;
}

export interface CssProPanelProps {
  snapshot: CssProSnapshot;
  onEdit: (property: string, value: string, scope: EditScope) => void;
  onPreview: (property: string, value: string | null) => void;
  onSetState: (state: string | null) => void;
  onSelectNode: (nodeId: number) => void;
  onReset: () => void;
  onCopy: (text: string, label: string) => void;
}

export interface CssProModule {
  mountCssPro: (host: HTMLElement, props: CssProPanelProps) => void;
  unmountCssPro: (host: HTMLElement) => void;
}
