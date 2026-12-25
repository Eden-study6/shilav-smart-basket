const FORMAT = new Intl.DateTimeFormat('he-IL', {
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Jerusalem',
});

/** "Last updated" line. The zone is fixed so server and client render the same text. */
export function FetchedAt({ iso }: { iso: string }) {
  return (
    <span>
      עודכן לאחרונה מאתר שילב: <time dateTime={iso}>{FORMAT.format(new Date(iso))}</time>
    </span>
  );
}
