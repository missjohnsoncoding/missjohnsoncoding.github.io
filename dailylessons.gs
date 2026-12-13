function createDailyLessonDoc() {
  var SOURCE_DOC_IDS = [
    "1sD7r43M21wKym4qT-7YvhIzsx0tRikjCjHEh4Nij6Tk",
    "1iEEhZUdrAZxoENp29sKiTL5K-P2DoYCvgnsqUcqMkJE",
    "1WwA4cEFXMm7tQueEvmHZpc-QIXl2H-KEn7f_L9WOFno",
    "1eM0RtVX5ba8oxUVo3pEViPveo3PE-EHuLgZ4IGOr080",
    "1ONNg_EGujY7Njx4uhtrdChDYc1AVwd5OD6xM8P1pOUE"
  ];
  var TARGET_FOLDER_ID = "1RtbPq62gO5FpdMr_U-zQU52i1mSZP2p8";

  var today = new Date();
  if (today > new Date(today.getFullYear(), 11, 12)) return;

  var lessonDate = new Date();
  lessonDate.setDate(lessonDate.getDate() + 1);

  var weekday = lessonDate.getDay();
  if (weekday === 0 || weekday === 6) return;

  var blockedRanges = [
    ["3/4", "11/4"],
    ["6/7", "17/7"],
    ["28/9", "9/10"]
  ];

  for (var r = 0; r < blockedRanges.length; r++) {
    if (isDateInRange_(lessonDate, blockedRanges[r][0], blockedRanges[r][1])) {
      return;
    }
  }

  var dateString = pad2_(lessonDate.getDate()) + "/" +
    pad2_(lessonDate.getMonth() + 1);
  var docName = "Lessons - " + dateString;

  var folder = DriveApp.getFolderById(TARGET_FOLDER_ID);
  var matchingFiles = folder.getFilesByName(docName);
  var outputDoc;

  if (matchingFiles.hasNext()) {
    outputDoc = DocumentApp.openById(matchingFiles.next().getId());
    outputDoc.getBody().clear();
  } else {
    outputDoc = DocumentApp.create(docName);
    var outputFile = DriveApp.getFileById(outputDoc.getId());
    folder.addFile(outputFile);
    DriveApp.getRootFolder().removeFile(outputFile);
  }

  var outputBody = outputDoc.getBody();
  var lessons = [];

  for (var s = 0; s < SOURCE_DOC_IDS.length; s++) {
    var sourceDoc = DocumentApp.openById(SOURCE_DOC_IDS[s]);
    var sourceBody = sourceDoc.getBody();
    var lesson = null;

    // Iterate top-level document elements so Heading 2 paragraphs, lists,
    // and tables are handled in their original order.
    for (var i = 0; i < sourceBody.getNumChildren(); i++) {
      var child = sourceBody.getChild(i);

      if (child.getType() === DocumentApp.ElementType.PARAGRAPH &&
          child.asParagraph().getHeading() === DocumentApp.ParagraphHeading.HEADING2) {
        if (lesson) lessons.push(lesson);

        var headingText = cleanPostMarkers_(child.asParagraph().getText()).trim();

        if (headingText.indexOf(dateString) === 0) {
          lesson = {
            heading: headingText,
            time: getTimeFromHeading_(headingText),
            sourceName: sourceDoc.getName(),
            subtitle: "",
            elements: []
          };
        } else {
          lesson = null;
        }

        continue;
      }

      if (!lesson) continue;

      var copiedElement = child.copy();
      cleanElementPostMarkers_(copiedElement);

      // The first non-empty content paragraph supplies the lesson title.
      // If checkbox text follows in that same paragraph, keep it as body text.
      if (!lesson.subtitle &&
          copiedElement.getType() === DocumentApp.ElementType.PARAGRAPH) {
        var paragraph = copiedElement.asParagraph();
        var paragraphText = paragraph.getText().trim();

        if (paragraphText) {
          var titleParts = extractLessonTitle_(paragraphText);
          lesson.subtitle = titleParts.title;

          if (titleParts.remainder) {
            paragraph.editAsText().setText(titleParts.remainder);
            lesson.elements.push(copiedElement);
          }
          continue;
        }
      }

      lesson.elements.push(copiedElement);
    }

    if (lesson) lessons.push(lesson);
  }

  lessons.sort(function(a, b) {
    return a.time - b.time;
  });

  for (var j = 0; j < lessons.length; j++) {
    var item = lessons[j];

    outputBody.appendParagraph(cleanSourceName_(item.sourceName))
      .setBold(true)
      .setFontSize(20)
      .setAlignment(DocumentApp.HorizontalAlignment.CENTER);

    outputBody.appendParagraph(item.heading)
      .setBold(true)
      .setItalic(true)
      .setFontSize(12)
      .setAlignment(DocumentApp.HorizontalAlignment.CENTER);

    if (item.subtitle) {
      outputBody.appendParagraph(item.subtitle)
        .setBold(true)
        .setFontSize(14)
        .setAlignment(DocumentApp.HorizontalAlignment.CENTER);
    }

    outputBody.appendParagraph("");

    for (var e = 0; e < item.elements.length; e++) {
      appendCopiedElement_(outputBody, item.elements[e]);
    }

    outputBody.appendParagraph("");
    outputBody.appendParagraph("════════════════════════════════════");
    outputBody.appendParagraph("");
  }

  outputDoc.saveAndClose();
}

function isDateInRange_(date, start, end) {
  var startParts = start.split("/");
  var endParts = end.split("/");
  var year = date.getFullYear();

  var startDate = new Date(year, Number(startParts[1]) - 1, Number(startParts[0]));
  var endDate = new Date(year, Number(endParts[1]) - 1, Number(endParts[0]));

  return date >= startDate && date <= endDate;
}

function pad2_(number) {
  return ("0" + number).slice(-2);
}

function getTimeFromHeading_(heading) {
  var match = heading.match(/-\s*(\d{1,2}:\d{2}\s*[AP]M)/i);
  if (!match) return 0;

  var parts = match[1].match(/(\d{1,2}):(\d{2})\s*([AP]M)/i);
  var hours = Number(parts[1]) % 12;
  if (parts[3].toUpperCase() === "PM") hours += 12;

  return hours * 60 + Number(parts[2]);
}

function cleanPostMarkers_(text) {
  return text
    .replace(/POST\s*\[/gi, "")
    .replace(/\]/g, "");
}

function cleanElementPostMarkers_(element) {
  if (element.getType() === DocumentApp.ElementType.PARAGRAPH ||
      element.getType() === DocumentApp.ElementType.LIST_ITEM) {
    var text = element.editAsText();
    text.replaceText("POST\\s*\\[", "");
    text.replaceText("\\]", "");
  } else if (element.getType() === DocumentApp.ElementType.TABLE) {
    var table = element.asTable();

    for (var row = 0; row < table.getNumRows(); row++) {
      var tableRow = table.getRow(row);

      for (var cell = 0; cell < tableRow.getNumCells(); cell++) {
        var tableCell = tableRow.getCell(cell);

        for (var child = 0; child < tableCell.getNumChildren(); child++) {
          cleanElementPostMarkers_(tableCell.getChild(child));
        }
      }
    }
  }
}

function extractLessonTitle_(text) {
  var checkboxIndex = text.search(/[☐☑□]/);

  if (checkboxIndex >= 0) {
    return {
      title: text.substring(0, checkboxIndex).trim(),
      remainder: text.substring(checkboxIndex).trim()
    };
  }

  return {
    title: text.trim(),
    remainder: ""
  };
}

function appendCopiedElement_(body, element) {
  var type = element.getType();

  if (type === DocumentApp.ElementType.PARAGRAPH) {
    body.appendParagraph(element.asParagraph());
  } else if (type === DocumentApp.ElementType.LIST_ITEM) {
    body.appendListItem(element.asListItem());
  } else if (type === DocumentApp.ElementType.TABLE) {
    body.appendTable(element.asTable());
  } else if (type === DocumentApp.ElementType.HORIZONTAL_RULE) {
    body.appendHorizontalRule();
  }
}

function cleanSourceName_(name) {
  return name
    .replace(/\[|\]/g, "")
    .replace(/^FROM\s*/i, "")
    .trim();
}
