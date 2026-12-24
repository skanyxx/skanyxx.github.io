// How many lines a text takes in a step of a flow. The build has no browser to ask, so it adds up the letter widths of
// Schibsted Grotesk (thousandths of the font size, for the characters from space to tilde).
const WIDTHS = {
  400: [254, 240, 353, 654, 564, 850, 686, 199, 309, 309, 443, 635, 265, 488, 280, 444, 611, 343, 572, 576, 584, 580, 595, 531, 579, 594, 280, 268, 635, 635, 635, 529, 885, 700, 645, 703, 697, 585, 561, 718, 720, 354, 536, 660, 545, 868, 729, 770, 615, 770, 633, 613, 644, 673, 678, 935, 652, 623, 595, 310, 444, 310, 635, 500, 500, 551, 589, 551, 589, 573, 341, 555, 567, 242, 272, 552, 262, 873, 581, 597, 590, 590, 401, 513, 340, 581, 554, 812, 559, 548, 504, 327, 239, 327, 635],
  600: [227, 265, 382, 694, 586, 888, 691, 213, 333, 333, 420, 635, 282, 473, 295, 466, 624, 381, 587, 592, 611, 602, 607, 554, 600, 608, 295, 285, 635, 635, 635, 551, 907, 724, 666, 712, 721, 598, 575, 726, 740, 398, 568, 701, 566, 910, 752, 769, 650, 769, 667, 635, 671, 700, 700, 980, 704, 645, 619, 342, 466, 342, 635, 500, 500, 579, 613, 571, 613, 587, 358, 569, 589, 268, 291, 586, 284, 897, 603, 605, 614, 613, 436, 532, 365, 603, 585, 854, 588, 585, 528, 347, 260, 347, 635]
};
const OTHER = 640;

export const textWidth = (text, size, weight = 400) =>
  [...text].reduce((sum, letter) => sum + (WIDTHS[weight][letter.charCodeAt(0) - 32] ?? OTHER), 0) * size / 1000;

export const lineCount = (text, size, weight, room) => {
  const space = textWidth(' ', size, weight);
  let lines = 1;
  let used = 0;
  for (const word of text.split(' ')) {
    const width = textWidth(word, size, weight);
    if (used > 0 && used + space + width > room) {
      lines += 1;
      used = 0;
    }
    used += (used > 0 ? space : 0) + width;
    if (used > room) { // a word longer than the line breaks inside
      lines += Math.ceil(used / room) - 1;
      used %= room;
    }
  }
  return lines;
};
