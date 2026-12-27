const dateFormatter = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Europe/Istanbul',
});

export function formatBlogDate(value: string) {
  return dateFormatter.format(new Date(value));
}
