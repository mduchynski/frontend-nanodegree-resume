/* Real presidents to compare your legacy score with. The scores are this game's own estimates on its 100-point scale.
   They loosely follow the order in surveys of historians and are not the surveys' numbers. score null = not scored, with the reason. */
(function (root) {
  const PG = root.PG = root.PG || {};
  PG.PRESIDENTS = [
    ['Abraham Lincoln', 'Republican', '1861–1865', 98], ['George Washington', 'No party', '1789–1797', 96], ['Franklin D. Roosevelt', 'Democrat', '1933–1945', 94], ['Theodore Roosevelt', 'Republican', '1901–1909', 90],
    ['Dwight D. Eisenhower', 'Republican', '1953–1961', 87], ['Harry S. Truman', 'Democrat', '1945–1953', 85], ['Thomas Jefferson', 'Democratic-Republican', '1801–1809', 84], ['John F. Kennedy', 'Democrat', '1961–1963', 83],
    ['Ronald Reagan', 'Republican', '1981–1989', 82], ['Barack Obama', 'Democrat', '2009–2017', 81], ['Lyndon B. Johnson', 'Democrat', '1963–1969', 80], ['James Monroe', 'Democratic-Republican', '1817–1825', 79],
    ['Woodrow Wilson', 'Democrat', '1913–1921', 78], ['William McKinley', 'Republican', '1897–1901', 77], ['John Adams', 'Federalist', '1797–1801', 76], ['James Madison', 'Democratic-Republican', '1809–1817', 76],
    ['John Quincy Adams', 'Democratic-Republican', '1825–1829', 75], ['James K. Polk', 'Democrat', '1845–1849', 75], ['Bill Clinton', 'Democrat', '1993–2001', 75], ['Ulysses S. Grant', 'Republican', '1869–1877', 73],
    ['George H. W. Bush', 'Republican', '1989–1993', 73], ['Andrew Jackson', 'Democrat', '1829–1837', 72], ['William Howard Taft', 'Republican', '1909–1913', 70], ['Calvin Coolidge', 'Republican', '1923–1929', 69],
    ['Grover Cleveland', 'Democrat', '1885–1889, 1893–1897', 68], ['Jimmy Carter', 'Democrat', '1977–1981', 67], ['Gerald Ford', 'Republican', '1974–1977', 65], ['George W. Bush', 'Republican', '2001–2009', 63],
    ['Chester A. Arthur', 'Republican', '1881–1885', 62], ['Richard Nixon', 'Republican', '1969–1974', 61], ['Benjamin Harrison', 'Republican', '1889–1893', 59], ['Rutherford B. Hayes', 'Republican', '1877–1881', 59],
    ['Martin Van Buren', 'Democrat', '1837–1841', 58], ['Zachary Taylor', 'Whig', '1849–1850', 57], ['Herbert Hoover', 'Republican', '1929–1933', 53], ['Warren G. Harding', 'Republican', '1921–1923', 50],
    ['Millard Fillmore', 'Whig', '1850–1853', 48], ['John Tyler', 'Whig, then no party', '1841–1845', 45], ['Franklin Pierce', 'Democrat', '1853–1857', 34], ['Andrew Johnson', 'National Union', '1865–1869', 30], ['James Buchanan', 'Democrat', '1857–1861', 27],
    ['William Henry Harrison', 'Whig', '1841', null, 'in office for only a month'], ['James A. Garfield', 'Republican', '1881', null, 'in office for only six months'],
    ['Donald Trump', 'Republican', '2017–2021, 2025–', null, 'too recent to judge'], ['Joe Biden', 'Democrat', '2021–2025', null, 'too recent to judge']
  ].map(([name, party, years, score, why]) => ({ name, party, years, score, why }));
  if (typeof module !== 'undefined') module.exports = PG;
})(typeof globalThis !== 'undefined' ? globalThis : window);
