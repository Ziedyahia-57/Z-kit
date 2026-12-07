# Attachment

## Description

The `Attachment` component displays a file attachment with its name, file type icon, size, upload status, and contextual action button.

It supports three states:

- `uploading`: Displays upload progress and a cancel action.
- `complete`: Displays the final file size and a remove action.
- `error`: Displays an error message and a retry action.

The component automatically selects an icon based on the file extension and formats numeric file sizes into readable units.

It does not upload files itself. Upload handling, status management, and file operations must be implemented by the parent application.

## Import

```jsx
import { Attachment } from 'z-kit';
```

## Basic Usage

```jsx
import { Attachment } from 'z-kit';

function App() {
  return (
    <Attachment
      name="quarterly-report.pdf"
      size={2500000}
      status="uploading"
      progress={42}
      onCancel={() => console.log('Upload cancelled')}
    />
  );
}
```

## Props

| Prop | Type | Default | Description |
|---|---|---|---|
| `name` | `string` | — | File name. Used to determine the displayed name, extension badge, and file icon. |
| `size` | `number \| string` | — | File size in bytes or an already-formatted size string. |
| `status` | `'uploading' \| 'complete' \| 'error'` | `'uploading'` | Determines the component's visual state and action. |
| `progress` | `number` | `undefined` | Upload progress from 0 to 100. Used only when uploading with known progress. |
| `indeterminate` | `boolean` | `false` | Forces indeterminate progress animation, even if a numeric progress value is provided. |
| `errorMessage` | `string` | `'Upload failed'` | Message displayed when the status is `error`. |
| `onCancel` | `() => void` | `undefined` | Called when the action button is clicked during uploading. |
| `onRetry` | `() => void` | `undefined` | Called when the action button is clicked in the error state. |
| `onRemove` | `() => void` | `undefined` | Called when the action button is clicked after upload completion. |

## Variants

The component does not expose visual variant or size props.

Its three supported statuses determine its appearance and available action.

### Uploading

```jsx
<Attachment
  name="report.pdf"
  size={2500000}
  status="uploading"
  progress={42}
  onCancel={handleCancel}
/>
```

Displays:
- File icon and name.
- Upload percentage and file size.
- Determinate progress bar.
- Cancel action.

### Complete

```jsx
<Attachment
  name="report.pdf"
  size={2500000}
  status="complete"
  onRemove={handleRemove}
/>
```

Displays:
- File icon and name.
- Formatted file size.
- Remove action.

### Error

```jsx
<Attachment
  name="report.pdf"
  size={2500000}
  status="error"
  errorMessage="Upload failed. Please try again."
  onRetry={handleRetry}
/>
```

Displays:
- File icon and name.
- Error message.
- Red error styling.
- Retry action.

## States and Behavior

### Progress Handling

The component supports determinate and indeterminate progress.

**Determinate progress**

Pass a numeric `progress` value between 0 and 100.

```jsx
<Attachment
  name="report.pdf"
  size={2500000}
  status="uploading"
  progress={65}
/>
```

The component:
- Clamps values below 0 to 0.
- Clamps values above 100 to 100.
- Rounds the displayed percentage to the nearest integer.
- Updates the progress bar width using the clamped value.

**Indeterminate progress**

Use this when the upload process does not provide byte-level progress updates.

```jsx
<Attachment
  name="report.pdf"
  size={2500000}
  status="uploading"
  indeterminate
/>
```

The progress bar displays a continuously moving segment instead of a percentage.

If `progress` is omitted or is not a valid number, progress is automatically treated as indeterminate unless explicitly overridden by the component's logic.

### Action Button Behavior

The action button changes according to the current status:

| Status | Action | Callback |
|---|---|---|
| `uploading` | Cancel | `onCancel` |
| `error` | Retry | `onRetry` |
| `complete` | Remove | `onRemove` |

Callbacks are optional. If the corresponding callback is omitted, clicking the action button does not perform an application-level operation.

### File Size Formatting

Numeric sizes are automatically formatted using binary units:

- B
- KB
- MB
- GB
- TB

Examples:

| Input | Display |
|---:|---|
| `0` | `0 B` |
| `500` | `500 B` |
| `1024` | `1.0 KB` |
| `2500000` | `2.4 MB` |

Already-formatted strings are displayed without numeric conversion.

### File Type Detection

The component detects the extension from the file name and selects an appropriate icon and color.

Supported categories include:

- Adobe files
- Images
- Audio
- Video
- Programming languages
- Markup and styling files
- Databases and spreadsheets
- Documents and presentations
- Captions and subtitles

Unknown extensions use the default file icon.

The extension badge is displayed in uppercase.

Files without a usable extension also use the default icon.

## Themes

Attachment supports dark mode through the global body attribute:

```html
<body data-dark="true">
```

Dark mode adjusts:
- Background and border colors.
- File name and size colors.
- File icon colors.
- Progress bar color.
- Error styling.

The component uses shared Z-kit design tokens.

## RTL Support

Attachment supports RTL layouts through the global `.rtl` class convention.

```html
<body class="rtl">
```

RTL-specific styling:
- Reverses the indeterminate progress animation.
- Keeps file names and file sizes left-to-right for readability.
- Uses logical margins for action button positioning.

The component does not expose a dedicated `rtl` prop.

## Styling

Styles are defined in:

```text
Attachment.scss
```

The stylesheet imports shared design tokens:

```scss
@use '../tokens';
```

### Root Element

The root element uses `.attachment`.

Additional classes:

| Class | Purpose |
|---|---|
| `.attachment--error` | Error state styling. |
| `.attachment--uploading` | Applied while uploading. |
| `.file-icon` | File type icon container. |
| `.attachment-details` | File name and status information. |
| `.file-name` | File name display. |
| `.file-size` | File size or status message. |
| `.error-text` | Error message styling. |
| `.loading-progress-track` | Progress bar track. |
| `.loading-progress-fill` | Determinate progress fill. |
| `.loading-progress-track--indeterminate` | Indeterminate progress animation. |

### Design Characteristics

- Minimum width: `175px`.
- Maximum width: `250px`.
- Width: `100%`.
- Padding: `8px`.
- Gap: `8px`.
- Border radius: `8px`.
- File icon dimensions: `2.5rem × 2.5rem`.

The component uses CSS transitions for background, border, color, and progress updates.

## Storybook

Stories are defined in:

```text
Attachment.stories.jsx
```

Available stories:

| Story | Description |
|---|---|
| `attachment` | Demonstrates the attachment component with configurable upload status and progress. |
| `attachmentRTL` | Demonstrates the attachment component with RTL content and layout. |

### Storybook Controls

| Control | Description |
|---|---|
| `darkmode` | Toggles dark mode. |
| `name` | Changes the file name and detected icon. |
| `size` | Changes the file size in bytes. |
| `status` | Selects uploading, complete, or error. |
| `indeterminate` | Toggles indeterminate progress while uploading. |
| `progress` | Controls determinate progress from 0 to 100. |
| `errorMessage` | Changes the displayed error message. |
| `onCancel` | Storybook action for cancellation. |
| `onRetry` | Storybook action for retrying. |
| `onRemove` | Storybook action for removal. |

The `indeterminate` control is available only while the status is uploading. The `progress` control is hidden when indeterminate mode is enabled.

## Accessibility

The progress indicator uses:

- `role="progressbar"`
- `aria-label`
- `aria-valuemin`
- `aria-valuemax`
- `aria-valuenow` when progress is determinate.

The action button receives a contextual accessible label:

- `Cancel upload`
- `Retry upload`
- `Remove file`

### Current Limitations

- The component does not expose a dedicated accessible label for the file itself.
- The file name and status are displayed as text, but are not explicitly associated with the action button.
- The progress indicator does not expose a separate textual status announcement mechanism.
- The component does not manage focus after an action.
- The root attachment container is not itself interactive; only its action button is clickable.

## AI Usage Guidelines

When using Attachment in an application:

1. Import it using the named export:

   ```jsx
   import { Attachment } from 'z-kit';
   ```

2. Provide `name` and `size`.
3. Use `status` to represent the actual upload lifecycle.
4. Pass `progress` when the upload API provides numeric progress updates.
5. Use `indeterminate` when progress cannot be measured.
6. Implement upload, cancellation, retry, and removal logic in the parent application.
7. Use the corresponding callback for each status.
8. Provide a meaningful `errorMessage` when an upload fails.
9. Do not assume the component uploads files or stores file data.
10. Use global dark-mode and RTL conventions instead of inventing component-specific props.

### Example: Parent-Controlled Upload State

```jsx
import { useState } from 'react';
import { Attachment } from 'z-kit';

function UploadItem() {
  const [status, setStatus] = useState('uploading');
  const [progress, setProgress] = useState(0);

  const handleCancel = () => {
    // Cancel the actual upload request here.
    setStatus('complete');
  };

  const handleRetry = () => {
    // Restart the actual upload request here.
    setStatus('uploading');
    setProgress(0);
  };

  const handleRemove = () => {
    // Remove the file from the parent application's state.
  };

  return (
    <Attachment
      name="report.pdf"
      size={2500000}
      status={status}
      progress={progress}
      onCancel={handleCancel}
      onRetry={handleRetry}
      onRemove={handleRemove}
    />
  );
}
```

This example demonstrates state coordination only. Actual upload and cancellation operations must be connected to the application's upload implementation.

## Known Limitations

- No built-in file selection or upload functionality.
- No internal upload state management.
- No built-in validation for file type or maximum file size.
- No dedicated visual variant or size props.
- Unknown file extensions use the default icon.
- File extension detection is based on the file name, not MIME type.
- `status` is not runtime-validated by the component. Use only the three documented values.
- `size` accepts formatted strings, but the component does not validate their format.
- The component does not forward arbitrary props to its root element.

## Source Files

```text
src/components/attachment/
├── Attachment.jsx
├── Attachment.scss
├── README.md
└── fileIcons/
```

Storybook:

```text
src/components/attachment/Attachment.stories.jsx
```