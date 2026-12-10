import {
  PDFDocument,
  StandardFonts,
  rgb,
  type PDFPage,
  type PDFFont,
  type PDFEmbeddedPage,
  type PDFImage,
} from "pdf-lib";
import type { Activity } from "@/types/activity";
import { getActivityCreatorFrames } from "@/lib/activityCreatorFrames";
import { getUserDisplayName } from "@/lib/userProfile";
import { parseActivityDetailsMarkdown } from "@/lib/activityDetailsMarkdown";

const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;
const PAGE_MARGIN = 54;

function sanitizeFileName(fileName: string) {
  return fileName
    .trim()
    .replace(/[^a-z0-9-_ ]/gi, "")
    .replace(/\s+/g, "_")
    .toLowerCase();
}

function formatDate(dateValue?: string) {
  if (!dateValue) {
    return "—";
  }

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}


function formatActivityVisibility(value?: Activity["visibility"]) {
  if (value === "club") return "My Club";
  if (value === "everyone") return "Everyone";
  return "Private";
}

function dataUrlToArrayBuffer(dataUrl: string) {
  const base64 = dataUrl.split(",")[1];

  if (!base64) {
    throw new Error("Invalid file data.");
  }

  const binaryString = window.atob(base64);
  const bytes = new Uint8Array(binaryString.length);

  for (let index = 0; index < binaryString.length; index += 1) {
    bytes[index] = binaryString.charCodeAt(index);
  }

  return bytes.buffer;
}

async function fileSourceToArrayBuffer(fileSource: string) {
  if (fileSource.startsWith("data:")) {
    return dataUrlToArrayBuffer(fileSource);
  }

  const response = await fetch(fileSource);

  if (!response.ok) {
    throw new Error("The activity file could not be downloaded.");
  }

  return response.arrayBuffer();
}

function normalizeLineBreaks(value: string) {
  return value
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/\\n/g, "\n");
}

function wrapText(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number
) {
  const normalizedText = normalizeLineBreaks(text || "—");
  const paragraphs = normalizedText.split("\n");
  const lines: string[] = [];

  paragraphs.forEach((paragraph, paragraphIndex) => {
    const trimmedParagraph = paragraph.trim();

    if (!trimmedParagraph) {
      lines.push("");
      return;
    }

    const words = trimmedParagraph.split(/[ \t]+/);
    let currentLine = "";

    words.forEach((word) => {
      const testLine = currentLine ? `${currentLine} ${word}` : word;
      const testWidth = font.widthOfTextAtSize(testLine, fontSize);

      if (testWidth <= maxWidth) {
        currentLine = testLine;
        return;
      }

      if (currentLine) {
        lines.push(currentLine);
      }

      currentLine = word;
    });

    if (currentLine) {
      lines.push(currentLine);
    }

    if (paragraphIndex < paragraphs.length - 1 && !trimmedParagraph) {
      return;
    }
  });

  return lines.length > 0 ? lines : ["—"];
}

function drawSectionLabel({
  page,
  label,
  x,
  y,
  font,
}: {
  page: PDFPage;
  label: string;
  x: number;
  y: number;
  font: PDFFont;
}) {
  page.drawText(label, {
    x,
    y,
    size: 10,
    font,
    color: rgb(0.36, 0.42, 0.5),
  });
}

function drawSectionValue({
  page,
  value,
  x,
  y,
  font,
  maxWidth,
  fontSize = 12,
  lineHeight = 16,
}: {
  page: PDFPage;
  value: string;
  x: number;
  y: number;
  font: PDFFont;
  maxWidth: number;
  fontSize?: number;
  lineHeight?: number;
}) {
  const lines = wrapText(value || "—", font, fontSize, maxWidth);

  let nextY = y;

  lines.forEach((line) => {
    if (line) {
      page.drawText(line, {
        x,
        y: nextY,
        size: fontSize,
        font,
        color: rgb(0.1, 0.15, 0.22),
      });
    }

    nextY -= lineHeight;
  });

  return nextY;
}

function drawMetadataBox({
  page,
  label,
  value,
  x,
  y,
  width,
  height,
  labelFont,
  valueFont,
}: {
  page: PDFPage;
  label: string;
  value: string;
  x: number;
  y: number;
  width: number;
  height: number;
  labelFont: PDFFont;
  valueFont: PDFFont;
}) {
  page.drawRectangle({
    x,
    y,
    width,
    height,
    borderColor: rgb(0.86, 0.88, 0.91),
    borderWidth: 1,
    color: rgb(0.98, 0.99, 1),
  });

  drawSectionLabel({
    page,
    label,
    x: x + 10,
    y: y + height - 14,
    font: labelFont,
  });

  drawSectionValue({
    page,
    value,
    x: x + 10,
    y: y + height - 29,
    font: valueFont,
    maxWidth: width - 20,
    fontSize: 11,
    lineHeight: 12,
  });
}

async function addPngPage(pdfDocument: PDFDocument, activity: Activity) {
  if (!activity.previewDataUrl) {
    throw new Error("No file data available for this activity.");
  }

  const imageBytes = await fileSourceToArrayBuffer(activity.previewDataUrl);
  const image = await pdfDocument.embedPng(imageBytes);

  const page = pdfDocument.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  const titleFont = await pdfDocument.embedFont(StandardFonts.HelveticaBold);

  const title = activity.activityName || "Untitled Activity";
  const titleX = PAGE_MARGIN;
  const titleY = PAGE_HEIGHT - PAGE_MARGIN;
  const titleSize = 16;

  page.drawText(title, {
    x: titleX,
    y: titleY,
    size: titleSize,
    font: titleFont,
    color: rgb(0.05, 0.13, 0.25),
  });

  const imageTopY = titleY - 24;
  const availableWidth = PAGE_WIDTH - PAGE_MARGIN * 2;
  const availableHeight = imageTopY - PAGE_MARGIN;

  const imageScale = Math.min(
    availableWidth / image.width,
    availableHeight / image.height
  );

  const imageWidth = image.width * imageScale;
  const imageHeight = image.height * imageScale;

  const x = (PAGE_WIDTH - imageWidth) / 2;
  const y = PAGE_MARGIN + (availableHeight - imageHeight) / 2;

  page.drawImage(image, {
    x,
    y,
    width: imageWidth,
    height: imageHeight,
  });
}

async function addOriginalPdfPages(pdfDocument: PDFDocument, activity: Activity) {
  if (!activity.previewDataUrl) {
    throw new Error("No file data available for this activity.");
  }

  const sourcePdfBytes = await fileSourceToArrayBuffer(activity.previewDataUrl);
  const sourcePdf = await PDFDocument.load(sourcePdfBytes);

  const copiedPages = await pdfDocument.copyPages(
    sourcePdf,
    sourcePdf.getPageIndices()
  );

  copiedPages.forEach((page) => {
    pdfDocument.addPage(page);
  });
}

async function addMetadataPage(pdfDocument: PDFDocument, activity: Activity) {
  const creatorDisplayName = activity.isCurriculumActivity && activity.createdBy === "AB3 Curriculum" ? "AB3 Curriculum" : await getUserDisplayName(activity.createdBy);
  let page = pdfDocument.addPage([PAGE_WIDTH, PAGE_HEIGHT]);

  const titleFont = await pdfDocument.embedFont(StandardFonts.HelveticaBold);
  const labelFont = await pdfDocument.embedFont(StandardFonts.HelveticaBold);
  const valueFont = await pdfDocument.embedFont(StandardFonts.Helvetica);
  const boldValueFont = await pdfDocument.embedFont(StandardFonts.HelveticaBold);
  const italicValueFont = await pdfDocument.embedFont(StandardFonts.HelveticaOblique);

  const contentWidth = PAGE_WIDTH - PAGE_MARGIN * 2;
  let y = PAGE_HEIGHT - PAGE_MARGIN;

  page.drawText(activity.activityName || "Untitled Activity", {
    x: PAGE_MARGIN,
    y,
    size: 22,
    font: titleFont,
    color: rgb(0.05, 0.13, 0.25),
  });

  y -= 34;

  const columnGap = 12;
  const rowGap = 10;
  const threeColumnWidth = (contentWidth - columnGap * 2) / 3;
  const compactBoxHeight = 44;

  drawMetadataBox({
    page,
    label: "Field Location",
    value: activity.fieldLocation || "—",
    x: PAGE_MARGIN,
    y: y - compactBoxHeight,
    width: threeColumnWidth,
    height: compactBoxHeight,
    labelFont,
    valueFont,
  });

  drawMetadataBox({
    page,
    label: "Game Phase",
    value: activity.gamePhase || "—",
    x: PAGE_MARGIN + threeColumnWidth + columnGap,
    y: y - compactBoxHeight,
    width: threeColumnWidth,
    height: compactBoxHeight,
    labelFont,
    valueFont,
  });

  drawMetadataBox({
    page,
    label: "Category",
    value: activity.category || "—",
    x: PAGE_MARGIN + threeColumnWidth * 2 + columnGap * 2,
    y: y - compactBoxHeight,
    width: threeColumnWidth,
    height: compactBoxHeight,
    labelFont,
    valueFont,
  });

  y -= compactBoxHeight + rowGap;

  const twoColumnWidth = (contentWidth - columnGap) / 2;
  const twoColumnHeight = compactBoxHeight;

  drawMetadataBox({
    page,
    label: "Positions Involved",
    value: activity.positionsInvolved || "—",
    x: PAGE_MARGIN,
    y: y - compactBoxHeight,
    width: threeColumnWidth,
    height: compactBoxHeight,
    labelFont,
    valueFont,
  });

  drawMetadataBox({
    page,
    label: "Activity Visibility",
    value: formatActivityVisibility(activity.visibility),
    x: PAGE_MARGIN + threeColumnWidth + columnGap,
    y: y - compactBoxHeight,
    width: threeColumnWidth,
    height: compactBoxHeight,
    labelFont,
    valueFont,
  });

  drawMetadataBox({
    page,
    label: "Number of Players",
    value:
      activity.numberOfPlayers === ""
        ? "—"
        : String(activity.numberOfPlayers),
    x: PAGE_MARGIN + threeColumnWidth * 2 + columnGap * 2,
    y: y - compactBoxHeight,
    width: threeColumnWidth,
    height: compactBoxHeight,
    labelFont,
    valueFont,
  });

  y -= compactBoxHeight + 18;

  const creatorFrames = getActivityCreatorFrames(activity.creatorState);
  if (activity.creatorState && creatorFrames.length > 0) {
    drawSectionLabel({
      page,
      label: "Activity Tabs",
      x: PAGE_MARGIN,
      y,
      font: labelFont,
    });

    y -= 18;
    y = drawSectionValue({
      page,
      value: creatorFrames.map((frame, index) => `${index + 1}. ${frame.name}`).join(" • "),
      x: PAGE_MARGIN,
      y,
      font: valueFont,
      maxWidth: contentWidth,
      fontSize: 11,
      lineHeight: 14,
    });
    y -= 10;
  }

  drawSectionLabel({
    page,
    label: "Activity Details",
    x: PAGE_MARGIN,
    y,
    font: labelFont,
  });

  y -= 20;

  const detailsBlocks = parseActivityDetailsMarkdown(activity.activityDetails || "—");
  const detailsFontSize = 12;
  const detailsLineHeight = 18;
  const detailsBlockGap = 5;

  function ensureDetailsSpace(requiredHeight: number) {
    if (y - requiredHeight >= PAGE_MARGIN) return;
    page = pdfDocument.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    y = PAGE_HEIGHT - PAGE_MARGIN;
    page.drawText("Activity Details — Continued", {
      x: PAGE_MARGIN, y, size: 16, font: titleFont, color: rgb(0.05, 0.13, 0.25),
    });
    y -= 28;
  }

  for (const block of detailsBlocks) {
    if (block.type === "blank") { y -= detailsLineHeight; continue; }
    ensureDetailsSpace(detailsLineHeight);
    const bulletIndent = block.type === "bullet" ? 14 : 0;
    if (block.type === "bullet") {
      page.drawText("•", { x: PAGE_MARGIN, y, size: detailsFontSize, font: valueFont, color: rgb(0.1, 0.15, 0.22) });
    }
    let currentX = PAGE_MARGIN + bulletIndent;
    for (const run of block.runs) {
      const runFont = run.bold ? boldValueFont : run.italic ? italicValueFont : valueFont;
      for (const word of run.text.split(/(\s+)/)) {
        const wordWidth = runFont.widthOfTextAtSize(word, detailsFontSize);
        if (currentX + wordWidth > PAGE_MARGIN + contentWidth && currentX > PAGE_MARGIN + bulletIndent) {
          y -= detailsLineHeight; currentX = PAGE_MARGIN + bulletIndent; ensureDetailsSpace(detailsLineHeight);
        }
        if (word) {
          page.drawText(word, { x: currentX, y, size: detailsFontSize, font: runFont, color: rgb(0.1, 0.15, 0.22) });
          if (run.underline && word.trim()) {
            page.drawLine({ start: { x: currentX, y: y - 1.5 }, end: { x: currentX + wordWidth, y: y - 1.5 }, thickness: 0.7, color: rgb(0.1, 0.15, 0.22) });
          }
        }
        currentX += wordWidth;
      }
    }
    y -= detailsLineHeight + detailsBlockGap;
  }

  y -= 14;
  ensureDetailsSpace(twoColumnHeight);

  drawMetadataBox({
    page,
    label: "Created By",
    value: creatorDisplayName,
    x: PAGE_MARGIN,
    y: y - twoColumnHeight,
    width: twoColumnWidth,
    height: twoColumnHeight,
    labelFont,
    valueFont,
  });

  drawMetadataBox({
    page,
    label: "Last Updated",
    value: formatDate(activity.updatedAt),
    x: PAGE_MARGIN + twoColumnWidth + columnGap,
    y: y - twoColumnHeight,
    width: twoColumnWidth,
    height: twoColumnHeight,
    labelFont,
    valueFont,
  });
}


export type ActivityPdfLayout =
  | "full-page"
  | "half-page"
  | "half-page-landscape-front"
  | "half-page-landscape-front-back"
  | "quarter-page";

type EmbeddedActivityPreview =
  | {
      kind: "png";
      image: PDFImage;
      width: number;
      height: number;
    }
  | {
      kind: "pdf";
      image: PDFEmbeddedPage;
      width: number;
      height: number;
    };

async function embedActivityPreview(
  pdfDocument: PDFDocument,
  activity: Activity
): Promise<EmbeddedActivityPreview> {
  if (!activity.previewDataUrl) {
    throw new Error("No activity preview is available for this activity.");
  }

  const previewBytes = await fileSourceToArrayBuffer(activity.previewDataUrl);

  if (activity.fileType === "image/png") {
    const image = await pdfDocument.embedPng(previewBytes);

    return {
      kind: "png",
      image,
      width: image.width,
      height: image.height,
    };
  }

  if (activity.fileType === "application/pdf") {
    const sourcePdf = await PDFDocument.load(previewBytes);
    const sourcePage = sourcePdf.getPage(0);
    const image = await pdfDocument.embedPage(sourcePage);

    return {
      kind: "pdf",
      image,
      width: sourcePage.getWidth(),
      height: sourcePage.getHeight(),
    };
  }

  throw new Error("Only PNG and PDF activities can be exported.");
}

function drawEmbeddedActivityPreview({
  page,
  preview,
  x,
  y,
  width,
  height,
}: {
  page: PDFPage;
  preview: EmbeddedActivityPreview;
  x: number;
  y: number;
  width: number;
  height: number;
}) {
  if (preview.kind === "png") {
    page.drawImage(preview.image, {
      x,
      y,
      width,
      height,
    });
    return;
  }

  page.drawPage(preview.image, {
    x,
    y,
    width,
    height,
  });
}


// Landscape US Letter folded along the center of its 11-inch edge. Each
// printable panel is 5.5 x 8.5 inches (396 x 612 PDF points).
const LANDSCAPE_WIDTH = 792;
const LANDSCAPE_HEIGHT = 612;
const FOLDED_PANEL_WIDTH = LANDSCAPE_WIDTH / 2;
const PANEL_INSET = 28;

async function addLandscapeHalfPageActivityLayout(
  pdfDocument: PDFDocument,
  activity: Activity,
  frontAndBack: boolean
) {
  const preview = await embedActivityPreview(pdfDocument, activity);
  const regular = await pdfDocument.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDocument.embedFont(StandardFonts.HelveticaBold);
  const italic = await pdfDocument.embedFont(StandardFonts.HelveticaOblique);
  const boldItalic = await pdfDocument.embedFont(StandardFonts.HelveticaBoldOblique);

  const pageFront = pdfDocument.addPage([LANDSCAPE_WIDTH, LANDSCAPE_HEIGHT]);
  const title = activity.activityName || "Untitled Activity";

  // On the front-only sheet the image is on the left panel and the details
  // are on the right. On a duplex sheet the image occupies the left panel of
  // side 1 and the details occupy the LEFT panel of side 2. The user must
  // print landscape, two-sided, FLIP ON LONG EDGE so they land on the same
  // physical half of the sheet (not opposite halves).
  const imagePanelX = 0;
  const imageAvailableWidth = FOLDED_PANEL_WIDTH - PANEL_INSET * 2;
  const imageAvailableHeight = LANDSCAPE_HEIGHT - PANEL_INSET * 2;
  const scale = Math.min(
    imageAvailableWidth / preview.width,
    imageAvailableHeight / preview.height
  );
  const imageWidth = preview.width * scale;
  const imageHeight = preview.height * scale;
  drawEmbeddedActivityPreview({
    page: pageFront,
    preview,
    x: imagePanelX + (FOLDED_PANEL_WIDTH - imageWidth) / 2,
    y: (LANDSCAPE_HEIGHT - imageHeight) / 2,
    width: imageWidth,
    height: imageHeight,
  });

  let detailsPage = frontAndBack
    ? pdfDocument.addPage([LANDSCAPE_WIDTH, LANDSCAPE_HEIGHT])
    : pageFront;
  const panelX = frontAndBack ? 0 : FOLDED_PANEL_WIDTH;
  const leftX = panelX + PANEL_INSET;
  const rightX = panelX + FOLDED_PANEL_WIDTH - PANEL_INSET;
  const lineHeight = 15.5;
  const blockGap = 4.5;
  const fontSize = 10.5;
  const ink = rgb(0.08, 0.12, 0.19);
  let y = LANDSCAPE_HEIGHT - PANEL_INSET - 16;

  const addDetailsPage = () => {
    if (frontAndBack) {
      // Maintain a front/back page pair for each additional physical sheet.
      pdfDocument.addPage([LANDSCAPE_WIDTH, LANDSCAPE_HEIGHT]);
    }
    detailsPage = pdfDocument.addPage([LANDSCAPE_WIDTH, LANDSCAPE_HEIGHT]);
    y = LANDSCAPE_HEIGHT - PANEL_INSET - 16;
    const continued = `${title} (continued)`;
    let size = 13;
    while (size > 9 && bold.widthOfTextAtSize(continued, size) > rightX - leftX) {
      size -= 0.5;
    }
    detailsPage.drawText(continued, { x: leftX, y, font: bold, size, color: ink });
    y -= 24;
  };

  const ensureLine = () => {
    if (y < PANEL_INSET + lineHeight) addDetailsPage();
  };

  let titleSize = 16;
  while (titleSize > 10 && bold.widthOfTextAtSize(title, titleSize) > rightX - leftX) {
    titleSize -= 0.5;
  }
  detailsPage.drawText(title, {
    x: leftX, y, font: bold, size: titleSize, color: ink,
    maxWidth: rightX - leftX,
  });
  y -= 28;
  detailsPage.drawText("Activity Details", {
    x: leftX, y, font: bold, size: 11, color: rgb(0.34, 0.4, 0.49),
  });
  y -= 20;

  // Reuse the existing Markdown parser so paragraphs, bullets, bold, italics
  // and underlining remain intact instead of exporting placeholder lines.
  const blocks = parseActivityDetailsMarkdown(activity.activityDetails || "—");
  for (const block of blocks) {
    if (block.type === "blank") {
      y -= lineHeight;
      continue;
    }
    const isBullet = block.type === "bullet";
    const textStart = leftX + (isBullet ? 13 : 0);
    let x = textStart;
    ensureLine();
    if (isBullet) {
      detailsPage.drawText("•", { x: leftX, y, font: regular, size: fontSize, color: ink });
    }
    for (const run of block.runs) {
      const font = run.bold
        ? (run.italic ? boldItalic : bold)
        : (run.italic ? italic : regular);
      for (const token of run.text.split(/(\s+)/)) {
        if (!token) continue;
        const tokenWidth = font.widthOfTextAtSize(token, fontSize);
        if (x > textStart && x + tokenWidth > rightX && token.trim()) {
          y -= lineHeight;
          ensureLine();
          x = textStart;
        }
        // Avoid overflowing long unbroken words beyond the fold or trim line.
        const chunks: string[] = [];
        if (tokenWidth > rightX - textStart && token.trim()) {
          let piece = "";
          for (const char of token) {
            if (piece && font.widthOfTextAtSize(piece + char, fontSize) > rightX - textStart) {
              chunks.push(piece);
              piece = "";
            }
            piece += char;
          }
          if (piece) chunks.push(piece);
        } else {
          chunks.push(token);
        }
        for (let i = 0; i < chunks.length; i += 1) {
          const chunk = chunks[i];
          if (i > 0 || (x > textStart && x + font.widthOfTextAtSize(chunk, fontSize) > rightX && chunk.trim())) {
            y -= lineHeight;
            ensureLine();
            x = textStart;
          }
          const width = font.widthOfTextAtSize(chunk, fontSize);
          detailsPage.drawText(chunk, { x, y, font, size: fontSize, color: ink });
          if (run.underline && chunk.trim()) {
            detailsPage.drawLine({
              start: { x, y: y - 1.5 }, end: { x: x + width, y: y - 1.5 },
              thickness: 0.6, color: ink,
            });
          }
          x += width;
        }
      }
    }
    y -= lineHeight + blockGap;
  }
}

async function addHalfPageActivityLayout(
  pdfDocument: PDFDocument,
  activity: Activity
) {
  const creatorDisplayName = activity.isCurriculumActivity && activity.createdBy === "AB3 Curriculum" ? "AB3 Curriculum" : await getUserDisplayName(activity.createdBy);
  const preview = await embedActivityPreview(pdfDocument, activity);

  const titleFont = await pdfDocument.embedFont(StandardFonts.HelveticaBold);
  const labelFont = await pdfDocument.embedFont(StandardFonts.HelveticaBold);
  const valueFont = await pdfDocument.embedFont(StandardFonts.Helvetica);
  const boldValueFont = await pdfDocument.embedFont(StandardFonts.HelveticaBold);
  const italicValueFont = await pdfDocument.embedFont(StandardFonts.HelveticaOblique);

  const contentWidth = PAGE_WIDTH - PAGE_MARGIN * 2;
  const pageBottom = PAGE_MARGIN;
  const detailsFontSize = 11;
  const detailsLineHeight = 16;
  const detailsBlockGap = 4.5;
  const sectionGap = 12;

  let page = pdfDocument.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  let y = PAGE_HEIGHT - PAGE_MARGIN;

  function drawPageTitle(isContinuation = false) {
    page.drawText(
      isContinuation
        ? `${activity.activityName || "Untitled Activity"} — Continued`
        : activity.activityName || "Untitled Activity",
      {
        x: PAGE_MARGIN,
        y,
        size: isContinuation ? 16 : 20,
        font: titleFont,
        color: rgb(0.05, 0.13, 0.25),
      }
    );

    y -= isContinuation ? 28 : 32;
  }

  function addContinuationPage() {
    page = pdfDocument.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    y = PAGE_HEIGHT - PAGE_MARGIN;
    drawPageTitle(true);
  }

  function ensureSpace(requiredHeight: number) {
    if (y - requiredHeight < pageBottom) {
      addContinuationPage();
    }
  }

  drawPageTitle(false);

  // Keep the activity image in roughly the upper half of page one.
  const maxPreviewHeight = 330;
  const maxPreviewWidth = contentWidth;
  const previewScale = Math.min(
    maxPreviewWidth / preview.width,
    maxPreviewHeight / preview.height
  );
  const previewWidth = preview.width * previewScale;
  const previewHeight = preview.height * previewScale;
  const previewX = (PAGE_WIDTH - previewWidth) / 2;
  const previewY = y - previewHeight;

  drawEmbeddedActivityPreview({
    page,
    preview,
    x: previewX,
    y: previewY,
    width: previewWidth,
    height: previewHeight,
  });

  y = previewY - 18;

  ensureSpace(24);
  drawSectionLabel({
    page,
    label: "Activity Details",
    x: PAGE_MARGIN,
    y,
    font: labelFont,
  });
  y -= 18;

  const detailsBlocks = parseActivityDetailsMarkdown(
    activity.activityDetails || "—"
  );

  for (const block of detailsBlocks) {
    if (block.type === "blank") {
      ensureSpace(detailsLineHeight);
      y -= detailsLineHeight;
      continue;
    }

    const bulletIndent = block.type === "bullet" ? 14 : 0;
    let currentX = PAGE_MARGIN + bulletIndent;
    let bulletDrawn = false;

    ensureSpace(detailsLineHeight);

    if (block.type === "bullet") {
      page.drawText("•", {
        x: PAGE_MARGIN,
        y,
        size: detailsFontSize,
        font: valueFont,
        color: rgb(0.1, 0.15, 0.22),
      });
      bulletDrawn = true;
    }

    for (const run of block.runs) {
      const runFont = run.bold
        ? boldValueFont
        : run.italic
          ? italicValueFont
          : valueFont;

      const words = run.text.split(/(\s+)/);

      for (const word of words) {
        if (!word) continue;

        const wordWidth = runFont.widthOfTextAtSize(word, detailsFontSize);
        const lineStartX = PAGE_MARGIN + bulletIndent;

        if (
          currentX + wordWidth > PAGE_MARGIN + contentWidth &&
          currentX > lineStartX
        ) {
          y -= detailsLineHeight;
          ensureSpace(detailsLineHeight);
          currentX = lineStartX;

          if (block.type === "bullet" && !bulletDrawn) {
            page.drawText("•", {
              x: PAGE_MARGIN,
              y,
              size: detailsFontSize,
              font: valueFont,
              color: rgb(0.1, 0.15, 0.22),
            });
            bulletDrawn = true;
          }
        }

        page.drawText(word, {
          x: currentX,
          y,
          size: detailsFontSize,
          font: runFont,
          color: rgb(0.1, 0.15, 0.22),
        });

        if (run.underline && word.trim()) {
          page.drawLine({
            start: { x: currentX, y: y - 1.5 },
            end: { x: currentX + wordWidth, y: y - 1.5 },
            thickness: 0.7,
            color: rgb(0.1, 0.15, 0.22),
          });
        }

        currentX += wordWidth;
      }
    }

    y -= detailsLineHeight + detailsBlockGap;
  }

  y -= sectionGap;

  const columnGap = 10;
  const threeColumnWidth = (contentWidth - columnGap * 2) / 3;
  const compactBoxHeight = 48;
  const rowGap = 10;

  ensureSpace(22);
  drawSectionLabel({
    page,
    label: "Activity Information",
    x: PAGE_MARGIN,
    y,
    font: labelFont,
  });
  y -= 16;

  ensureSpace(compactBoxHeight);

  drawMetadataBox({
    page,
    label: "Field Location",
    value: activity.fieldLocation || "—",
    x: PAGE_MARGIN,
    y: y - compactBoxHeight,
    width: threeColumnWidth,
    height: compactBoxHeight,
    labelFont,
    valueFont,
  });

  drawMetadataBox({
    page,
    label: "Game Phase",
    value: activity.gamePhase || "—",
    x: PAGE_MARGIN + threeColumnWidth + columnGap,
    y: y - compactBoxHeight,
    width: threeColumnWidth,
    height: compactBoxHeight,
    labelFont,
    valueFont,
  });

  drawMetadataBox({
    page,
    label: "Category",
    value: activity.category || "—",
    x: PAGE_MARGIN + (threeColumnWidth + columnGap) * 2,
    y: y - compactBoxHeight,
    width: threeColumnWidth,
    height: compactBoxHeight,
    labelFont,
    valueFont,
  });

  y -= compactBoxHeight + rowGap;
  ensureSpace(compactBoxHeight);

  drawMetadataBox({
    page,
    label: "Positions Involved",
    value: activity.positionsInvolved || "—",
    x: PAGE_MARGIN,
    y: y - compactBoxHeight,
    width: threeColumnWidth,
    height: compactBoxHeight,
    labelFont,
    valueFont,
  });

  drawMetadataBox({
    page,
    label: "Activity Visibility",
    value: formatActivityVisibility(activity.visibility),
    x: PAGE_MARGIN + threeColumnWidth + columnGap,
    y: y - compactBoxHeight,
    width: threeColumnWidth,
    height: compactBoxHeight,
    labelFont,
    valueFont,
  });

  drawMetadataBox({
    page,
    label: "Number of Players",
    value:
      activity.numberOfPlayers === ""
        ? "—"
        : String(activity.numberOfPlayers),
    x: PAGE_MARGIN + (threeColumnWidth + columnGap) * 2,
    y: y - compactBoxHeight,
    width: threeColumnWidth,
    height: compactBoxHeight,
    labelFont,
    valueFont,
  });

  y -= compactBoxHeight + rowGap;

  const creatorFrames = getActivityCreatorFrames(activity.creatorState);

  if (activity.creatorState && creatorFrames.length > 0) {
    ensureSpace(44);
    drawMetadataBox({
      page,
      label: "Activity Tabs",
      value: creatorFrames
        .map((frame, index) => `${index + 1}. ${frame.name}`)
        .join(" • "),
      x: PAGE_MARGIN,
      y: y - compactBoxHeight,
      width: contentWidth,
      height: compactBoxHeight,
      labelFont,
      valueFont,
    });
    y -= compactBoxHeight + rowGap;
  }

  const twoColumnWidth = (contentWidth - columnGap) / 2;
  ensureSpace(compactBoxHeight);

  drawMetadataBox({
    page,
    label: "Created By",
    value: creatorDisplayName,
    x: PAGE_MARGIN,
    y: y - compactBoxHeight,
    width: twoColumnWidth,
    height: compactBoxHeight,
    labelFont,
    valueFont,
  });

  drawMetadataBox({
    page,
    label: "Last Updated",
    value: formatDate(activity.updatedAt),
    x: PAGE_MARGIN + twoColumnWidth + columnGap,
    y: y - compactBoxHeight,
    width: twoColumnWidth,
    height: compactBoxHeight,
    labelFont,
    valueFont,
  });
}


async function addQuarterPageActivityLayout(
  pdfDocument: PDFDocument,
  activity: Activity
) {
  const creatorDisplayName = activity.isCurriculumActivity && activity.createdBy === "AB3 Curriculum" ? "AB3 Curriculum" : await getUserDisplayName(activity.createdBy);
  const preview = await embedActivityPreview(pdfDocument, activity);

  const titleFont = await pdfDocument.embedFont(StandardFonts.HelveticaBold);
  const labelFont = await pdfDocument.embedFont(StandardFonts.HelveticaBold);
  const valueFont = await pdfDocument.embedFont(StandardFonts.Helvetica);
  const boldValueFont = await pdfDocument.embedFont(StandardFonts.HelveticaBold);
  const italicValueFont = await pdfDocument.embedFont(StandardFonts.HelveticaOblique);

  const contentWidth = PAGE_WIDTH - PAGE_MARGIN * 2;
  const pageBottom = PAGE_MARGIN;
  const detailsFontSize = 11;
  const detailsLineHeight = 16;
  const detailsBlockGap = 4.5;

  let page = pdfDocument.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  let y = PAGE_HEIGHT - PAGE_MARGIN;

  function drawPageTitle(isContinuation = false) {
    page.drawText(
      isContinuation
        ? `${activity.activityName || "Untitled Activity"} — Activity Details Continued`
        : activity.activityName || "Untitled Activity",
      {
        x: PAGE_MARGIN,
        y,
        size: isContinuation ? 16 : 20,
        font: titleFont,
        color: rgb(0.05, 0.13, 0.25),
      }
    );

    y -= isContinuation ? 30 : 34;
  }

  function addContinuationPage() {
    page = pdfDocument.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    y = PAGE_HEIGHT - PAGE_MARGIN;
    drawPageTitle(true);
  }

  function ensureDetailsSpace(requiredHeight: number) {
    if (y - requiredHeight < pageBottom) {
      addContinuationPage();
    }
  }

  drawPageTitle(false);

  const topSectionTop = y;
  const maxTopSectionHeight = 330;

  const columnGap = 14;
  const leftColumnWidth = 226;
  const rightColumnX = PAGE_MARGIN + leftColumnWidth + columnGap;
  const rightColumnWidth = contentWidth - leftColumnWidth - columnGap;

  // Activity image in the upper-left quarter.
  const previewScale = Math.min(
    leftColumnWidth / preview.width,
    maxTopSectionHeight / preview.height
  );
  const previewWidth = preview.width * previewScale;
  const previewHeight = preview.height * previewScale;
  const previewX = PAGE_MARGIN + (leftColumnWidth - previewWidth) / 2;
  const previewY = topSectionTop - previewHeight;
  const topSectionBottom = previewY;

  drawEmbeddedActivityPreview({
    page,
    preview,
    x: previewX,
    y: previewY,
    width: previewWidth,
    height: previewHeight,
  });

  // Eight evenly spaced metadata boxes in the upper-right.
  // The grid uses the rendered image height so the first and last rows
  // align exactly with the top and bottom edges of the picture.
  const boxColumnGap = 10;
  const boxRowGap = 10;
  const boxWidth = (rightColumnWidth - boxColumnGap) / 2;
  const boxHeight = (previewHeight - boxRowGap * 3) / 4;

  const metadataBoxes = [
    {
      label: "Field Location",
      value: activity.fieldLocation || "—",
    },
    {
      label: "Game Phase",
      value: activity.gamePhase || "—",
    },
    {
      label: "Positions Involved",
      value: activity.positionsInvolved || "—",
    },
    {
      label: "Category",
      value: activity.category || "—",
    },
    {
      label: "Number of Players",
      value:
        activity.numberOfPlayers === ""
          ? "—"
          : String(activity.numberOfPlayers),
    },
    {
      label: "Activity Visibility",
      value: formatActivityVisibility(activity.visibility),
    },
    {
      label: "Created By",
      value: creatorDisplayName,
    },
    {
      label: "Last Updated",
      value: formatDate(activity.updatedAt),
    },
  ];

  metadataBoxes.forEach((box, index) => {
    const row = Math.floor(index / 2);
    const column = index % 2;
    const boxX = rightColumnX + column * (boxWidth + boxColumnGap);
    const boxY =
      topSectionTop -
      boxHeight -
      row * (boxHeight + boxRowGap);

    drawMetadataBox({
      page,
      label: box.label,
      value: box.value,
      x: boxX,
      y: boxY,
      width: boxWidth,
      height: boxHeight,
      labelFont,
      valueFont,
    });
  });

  // Activity Details use the full bottom half of page one.
  y = topSectionBottom - 24;

  drawSectionLabel({
    page,
    label: "Activity Details",
    x: PAGE_MARGIN,
    y,
    font: labelFont,
  });

  y -= 20;

  const detailsBlocks = parseActivityDetailsMarkdown(
    activity.activityDetails || "—"
  );

  for (const block of detailsBlocks) {
    if (block.type === "blank") {
      ensureDetailsSpace(detailsLineHeight);
      y -= detailsLineHeight;
      continue;
    }

    const bulletIndent = block.type === "bullet" ? 14 : 0;
    const lineStartX = PAGE_MARGIN + bulletIndent;
    let currentX = lineStartX;

    ensureDetailsSpace(detailsLineHeight);

    if (block.type === "bullet") {
      page.drawText("•", {
        x: PAGE_MARGIN,
        y,
        size: detailsFontSize,
        font: valueFont,
        color: rgb(0.1, 0.15, 0.22),
      });
    }

    for (const run of block.runs) {
      const runFont = run.bold
        ? boldValueFont
        : run.italic
          ? italicValueFont
          : valueFont;

      for (const word of run.text.split(/(\s+)/)) {
        if (!word) continue;

        const wordWidth = runFont.widthOfTextAtSize(word, detailsFontSize);

        if (
          currentX + wordWidth > PAGE_MARGIN + contentWidth &&
          currentX > lineStartX
        ) {
          y -= detailsLineHeight;
          ensureDetailsSpace(detailsLineHeight);
          currentX = lineStartX;
        }

        page.drawText(word, {
          x: currentX,
          y,
          size: detailsFontSize,
          font: runFont,
          color: rgb(0.1, 0.15, 0.22),
        });

        if (run.underline && word.trim()) {
          page.drawLine({
            start: { x: currentX, y: y - 1.5 },
            end: { x: currentX + wordWidth, y: y - 1.5 },
            thickness: 0.7,
            color: rgb(0.1, 0.15, 0.22),
          });
        }

        currentX += wordWidth;
      }
    }

    y -= detailsLineHeight + detailsBlockGap;
  }
}

export async function buildActivityPdf(
  activity: Activity,
  layout: ActivityPdfLayout = "full-page"
) {
  if (!activity.previewDataUrl) {
    throw new Error("No activity preview is available for this activity.");
  }

  const pdfDocument = await PDFDocument.create();

  if (layout === "half-page-landscape-front" || layout === "half-page-landscape-front-back") {
    await addLandscapeHalfPageActivityLayout(
      pdfDocument, activity, layout === "half-page-landscape-front-back"
    );
  } else if (layout === "quarter-page") {
    await addQuarterPageActivityLayout(pdfDocument, activity);
  } else if (layout === "half-page") {
    await addHalfPageActivityLayout(pdfDocument, activity);
  } else {
    if (activity.fileType === "application/pdf") {
      await addOriginalPdfPages(pdfDocument, activity);
    } else if (activity.fileType === "image/png") {
      await addPngPage(pdfDocument, activity);
    } else {
      throw new Error("Only PNG and PDF activities can be exported.");
    }

    await addMetadataPage(pdfDocument, activity);
  }

  return pdfDocument.save();
}

export async function downloadActivityAsPdf(
  activity: Activity,
  layout: ActivityPdfLayout = "full-page"
) {
  const pdfBytes = await buildActivityPdf(activity, layout);
  const pdfBlob = new Blob([new Uint8Array(pdfBytes)], {
    type: "application/pdf",
  });

  const pdfUrl = window.URL.createObjectURL(pdfBlob);

  const fileNameBase = sanitizeFileName(activity.activityName || "activity");
  const downloadLink = document.createElement("a");
  const layoutSuffix =
    layout === "half-page-landscape-front"
      ? "half_page_landscape_front"
      : layout === "half-page-landscape-front-back"
        ? "half_page_landscape_front_back"
        : layout === "quarter-page"
      ? "quarter_page"
      : layout === "half-page"
        ? "half_page"
        : "full_page";

  downloadLink.href = pdfUrl;
  downloadLink.download = `${
    fileNameBase || "activity"
  }_${layoutSuffix}.pdf`;

  document.body.appendChild(downloadLink);
  downloadLink.click();
  document.body.removeChild(downloadLink);

  window.URL.revokeObjectURL(pdfUrl);
}

