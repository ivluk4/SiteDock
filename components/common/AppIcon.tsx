import {
  Add,
  ArrowDown2,
  ArrowLeft,
  ArrowRight2,
  ArrowUp,
  ArrowUp2,
  Bookmark,
  BookSaved,
  Brush,
  Category,
  Check,
  Clock,
  CloseCircle,
  Code1,
  Colorfilter,
  ColorSwatch,
  Copy,
  DocumentDownload,
  DocumentText,
  DocumentUpload,
  Edit2,
  ExportSquare,
  Eye,
  EyeSlash,
  Folder2,
  FolderOpen,
  Gallery,
  GallerySlash,
  Global,
  HambergerMenu,
  Image,
  Import,
  InfoCircle,
  Layer,
  Menu,
  Minus,
  More,
  NoteText,
  Refresh,
  RowVertical,
  SaveAdd,
  SearchNormal1,
  SearchStatus,
  Setting2,
  Share,
  ShieldTick,
  Sort,
  Stop,
  Tag,
  TickSquare,
  Translate,
  Trash,
  type IconProps,
} from 'iconsax-react-native'
import Svg, { Circle, Path, Rect } from 'react-native-svg'

function AiAntennaIcon({ size = 20, color = '#ffffff' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M7.26 6.94L6.2 7.18C5.44 7.35 4.85 7.95 4.67 8.71L4.42 9.77C4.4 9.88 4.23 9.88 4.21 9.77L3.97 8.71C3.8 7.95 3.2 7.36 2.44 7.18L1.38 6.93C1.27 6.91 1.27 6.74 1.38 6.72L2.44 6.48C3.2 6.31 3.79 5.71 3.97 4.95L4.22 3.89C4.24 3.78 4.41 3.78 4.43 3.89L4.67 4.95C4.84 5.71 5.44 6.3 6.2 6.48L7.26 6.73C7.37 6.75 7.37 6.92 7.26 6.94Z"
        stroke={color}
        strokeWidth={1.5}
        strokeMiterlimit={10}
      />
      <Path
        d="M7.17 2.92C7.49 2.63 8 2.66 8.27 2.99L18.98 14.01C19.29 14.33 19.25 14.85 18.9 15.13C15.93 17.53 11.49 17.28 8.76 14.55C6.03 11.82 5.78 7.38 8.18 4.41"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx={16.5} cy={7.5} r={1.6} stroke={color} strokeWidth={1.5} />
      <Path
        d="M15.3 6.4L9.5 4.2M17.6 8.7L19.6 14.4"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
      />
      <Path
        d="M7.5 13L6.2 18M12 16.5L14.5 18"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Rect
        x={4.5}
        y={18}
        width={14.5}
        height={3}
        rx={1.5}
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

const ICON_MAP = {
  add: Add,
  'arrow-back': ArrowLeft,
  'arrow-drop-down': ArrowDown2,
  'art-track': Layer,
  backup: Folder2,
  block: ShieldTick,
  'bookmark-add': SaveAdd,
  'bookmark-border': Bookmark,
  bookmarks: BookSaved,
  check: Check,
  'check-box': TickSquare,
  'check-box-outline-blank': Stop,
  'chevron-right': ArrowRight2,
  close: CloseCircle,
  'color-lens': ColorSwatch,
  'content-copy': Copy,
  delete: Trash,
  'drag-handle': HambergerMenu,
  'drive-file-move': FolderOpen,
  edit: Edit2,
  'edit-note': NoteText,
  'expand-less': ArrowUp2,
  'expand-more': ArrowDown2,
  'file-download': DocumentDownload,
  'file-upload': DocumentUpload,
  history: Clock,
  html: Code1,
  image: Image,
  'image-not-supported': GallerySlash,
  'info-outline': InfoCircle,
  'keyboard-arrow-down': ArrowDown2,
  language: Global,
  list: Menu,
  'more-vert': More,
  'open-in-browser': ExportSquare,
  palette: Colorfilter,
  preview: Eye,
  refresh: Refresh,
  remove: Minus,
  'save-alt': Import,
  search: SearchNormal1,
  'search-off': SearchStatus,
  sell: Tag,
  settings: Setting2,
  share: Share,
  shield: ShieldTick,
  'site-health': AiAntennaIcon,
  sort: Sort,
  subject: DocumentText,
  translate: Translate,
  'vertical-align-top': ArrowUp,
  'view-agenda': RowVertical,
  'view-list': Category,
  visibility: Eye,
  'visibility-off': EyeSlash,
  wallpaper: Gallery,
  web: Brush,
} as const

export type AppIconName = keyof typeof ICON_MAP

export function AppIcon({
  name,
  size = 20,
  color = '#ffffff',
  variant = 'Linear',
}: {
  name: AppIconName
  size?: number
  color?: string
  variant?: IconProps['variant']
}) {
  const Component = ICON_MAP[name]
  return <Component size={size} color={color} variant={variant} />
}
