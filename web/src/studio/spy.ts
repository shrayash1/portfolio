/** Which section the reader is in: the last one whose top has passed the line, or the last of all at the end of the page.
 *  Sections come in page order. */
export const sectionAt = (tops: number[], line: number, atEnd: boolean) => atEnd ? tops.length - 1 : Math.max(0, tops.filter((t) => t <= line).length - 1);
