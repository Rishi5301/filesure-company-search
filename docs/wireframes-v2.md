# Screens: what each one shows and says

This file is complete on its own. It covers a search page over 600 fictional Indian companies that helps people find the right one, even with misspellings, old names and near-identical names.

**Status, 28 Dec 2026.** The user approved the behaviour in section 4, the layouts, and the overall design direction. The pages are built in `app/`, and this file describes what they show. Final visual feedback is still to come. Items marked **Decided** were settled by the user.

**Sizes in this file are from the wireframes.** The built sizes and colours are in `app/styles.css`. Section 1 only matters if Figma is used again.

## 1. How to draw in Figma

For later, if Figma is used again. The style also applies to the HTML wireframes.

- **File:** the project's Figma file, named "filesure".
- **Copy the style from** page "Wireframes (low-fi)" (`0:1`), which holds the first version. **Do not change, move or delete anything on that page.** Copy frames; do not edit them.
- **Draw on** page "Wireframes v2" (`21:760`). It already has three components, whose look nobody has checked yet: desktop row `21:761`, mobile row `21:778`, suggestion chip `21:794`.
- **Each screen** needs a desktop frame 1280 wide and a mobile frame 390 wide, side by side, with the screen number and name above.
- **Low fidelity:** greyscale only, no brand colours. Links to other pages do not need to work.

First-version frames to copy from:

| Screen | Desktop | Mobile |
|---|---|---|
| Empty search | `11:4` | `11:41` |
| Similar names | `11:80` | `11:191` |
| One company | `11:298` | `11:341` |
| Several groups | `11:642` | `11:1015` |
| No match | `11:386` | `11:415` |
| Company page | `11:446` | `11:544` |

**Style**

- Fonts: Geist; Geist Mono for company numbers only.
- Text sizes: company name 16 regular (24 line height on desktop, 22 on mobile); date and state 15 semibold; company number 14 on desktop, 13 on mobile; old name 14; status 13.
- Greys: text `#1F1F1F`, secondary text `#555555`, lines `#D4D4D4`, light fill `#F4F4F4`, control borders `#767676`, fill for any status other than Active `#E2E2E2`.
- Page padding: 80 at the sides on desktop, 16 on mobile. Everything that can be tapped on mobile is at least 44 by 44.

## 2. Parts used on every screen

**Header.** "Company search" on the left, "Demo dataset · 600 companies" on the right. About 48 tall on mobile. (**Decided:** a short label like this, with a clear statement elsewhere that the companies are fictional.)

**Search box.** Label "Company name or number", filled with the search text shown for each screen. A "Search" button, and a cross named "Clear search" when something is typed.

**Filters.** 640px and wider: two menus, "State" and "Status", on the result count's line. Mobile: one 44-tall "Filters" button on that line. **Decided:** one choice per filter. Screens without results have no filters unless stated.

**Filters stay in reach on long mobile lists (Decided; the design is proposed).** The line with the count and the "Filters" button sticks to the top of the screen while the results scroll. It is one 48-tall bar, about 6% of an 844-tall phone. It is the same line, not a second copy, and it needs no script. When filters are on, the button says how many: "Filters (2)". Also considered: a floating round button, which covers part of a row; a bar that only returns when scrolling up, which is easy to miss and needs a script; and a bar at the bottom, which competes with the browser's own bar.

**Filter sheet on mobile.** The button at the bottom says "Show N companies" and updates as choices change, before anything is applied. The numbers come from the search answer already on the page, so choosing sends no new request. The count beside each choice also updates.

**Choices with no results (Decided).** They stay visible with their count, 0, but cannot be chosen. A filter that is already chosen is never disabled, even at 0, and "Any" and "Clear" always work. Closing the sheet without "Show" changes nothing.

**Order from top to bottom:** header, search box, count with filters, any short message, results, footer.

**Mobile space (Decided: reduce it).** The first company name should start about 250 from the top on screen 2a. In the first version it started at 472 there, 323 on "One company" and 648 on "Several groups".

**Footer.** "All companies on this site are fictional. Any likeness to a real company is accidental." and "An independent demo, not a FileSure product." (**Decided**)

### Result row

- **Decided:** every row shows the full registered name, incorporation date, state and company number. It also shows the status.
- **1000px and wider:** aligned columns: name (takes the remaining width), incorporated, state, company number, status, then "View" with a right arrow (only the arrow below 1200px). Column headings above the first row.
- **640 to 999px (Decided: a layout of its own):** two lines. Line 1: name, status, arrow. Line 2: date, state and company number, lined up from row to row.
- **Below 640px:** stacked. Line 1: name, with a right arrow at the end. Line 2: date and state. Line 3: company number, with the status at the right.
- **Decided:** it must be clear that a row opens the company page. The whole row is one link.
- **Company numbers (Decided)** are grouped by small gaps: `U16488 TG 1997 PTC 100685`. The gaps are CSS only, so copying, selecting and finding in the page use the plain number, and screen readers get one value.
- **Status (Decided):** every status has its own words, icon and colour. Active green, Strike Off red, Under Liquidation amber, Amalgamated grey.
- Never write "Best match".

**Old names. Decided:** the two uses below must look different. A company never shows both.

| In the tables | Meaning | How it looks |
|---|---|---|
| Context | The company had this name, but it is not why it was found | One small grey line under the name: "Formerly Harbourly Trading Pvt Ltd" |
| **Reason** | The search matched this old name | A light grey block with a dark bar on its left. Small text "Your search matches its previous name", then that name in semibold |

If another company uses a matched previous name now, add under it: "Another company has this name today".

**Count of current and previous names (Decided).** When at least one result was found by a previous name, show one line under the count, such as "4 current-name matches · 3 previous-name matches". Leave it out when no previous name matched. These are counts of the results shown.

**Match label.** On screen 4a, a small line above the company name, such as "Matches your search year, 1997".

## 3. Screens

### 1. Empty search

- Title: "Find the right company"
- Text (**Decided**): "Search by company name, previous name or company number. Even if you're unsure of the spelling."
- Under the search box: "Try an example", with four links: "A shared name: manthan logistics 2012", "A previous name: harbourly electricals", "A misspelt name: jaldara trading", "A company number: U16488TG1997PTC100685".

### 2a. Similar names

- Search text: `manthan logistics 2012`
- Count on desktop: "7 companies for “manthan logistics 2012”". On mobile: "7 companies".
- One line under it: "5 share the exact name Manthan Logistics Private Limited"
- **Decided:** give the count and the reason for the order only once. The first version's grey group heading, second count and sentence about 2012 are gone.

Heading: "Matches your search year, 2012"

| # | Registered name | Incorporated | State | Company number | Status | Old name |
|---|---|---|---|---|---|---|
| 1 | Manthan Logistics Private Limited | 7 Jan 2012 | Maharashtra | U36240MH2012PTC125756 | Amalgamated |  |

Heading: "Other years"

| # | Registered name | Incorporated | State | Company number | Status | Old name |
|---|---|---|---|---|---|---|
| 1 | Manthan Logistics Private Limited | 19 Nov 2006 | Rajasthan | U10578RJ2006PTC147813 | Active |  |
| 2 | Manthan Logistics Private Limited | 5 Dec 2000 | Telangana | U98736TG2000PTC157129 | Active | Context: Harbourly Trading Pvt Ltd |
| 3 | Manthan Logistics Private Limited | 23 Oct 1997 | Telangana | U16488TG1997PTC100685 | Active | Context: Harbourly Electricals Private Limited |
| 4 | Manthan Logistics Private Limited | 25 Apr 1994 | Karnataka | U41667KA1994PTC104110 | Active |  |
| 5 | Manthan Logistics Limited | 17 Feb 2018 | Kerala | U10105KL2018PLC137675 | Amalgamated |  |
| 6 | Manthan Logistics India Private Limited | 11 Jun 2008 | Rajasthan | U42931RJ2008PTC175761 | Amalgamated |  |

### 2b. One company

- Search text: `jaldara trading` (misspelt on purpose)
- Count: "1 company"
- Message: "You typed “jaldara”. We searched for “jaldhara”."
- **Decided:** this message is only for corrected spelling. A match on the beginning of a word is not a correction: `ma` finding Manthan and `kaveri` finding Kaveriya show no such message.
- No group heading.

| # | Registered name | Incorporated | State | Company number | Status | Old name |
|---|---|---|---|---|---|---|
| 1 | Jaldhara Trading Private Limited | 16 Jun 2005 | West Bengal | U24017WB2005PTC127948 | Active | Context: Indrayani Healthcare Private Limited |

### 2c. Several groups

- Search text: `kaveriya`
- Count: "28 companies"
- One line under it: "27 current-name matches · 1 previous-name match"
- Label "Add a word", then chips: "chemicals 6", "trading 6", "electricals 3", "foods 3", "infra 2" and a "5 more" button. The other five are packaging 2, software 2, steels 2, logistics 1, textiles 1. On mobile the chips are one line that scrolls sideways.
- Ten groups, in this order. Each heading has the name and count. The first version's sentence about who uses the name today is gone.
- **Decided:** the mobile page also shows all 28, without pages.


**Kaveriya Chemicals, 6 companies**  
Line under the heading: "3 share the exact name Kaveriya Chemicals Private Limited. 2 share the exact name Kaveriya Chemicals India Private Limited."

| # | Registered name | Incorporated | State | Company number | Status | Old name |
|---|---|---|---|---|---|---|
| 1 | Kaveriya Chemicals Private Limited | 4 Sep 2018 | West Bengal | U27588WB2018PTC134387 | Active |  |
| 2 | Kaveriya Chemicals Private Limited | 8 Dec 2009 | Uttar Pradesh | U83575UP2009PTC143840 | Active |  |
| 3 | Kaveriya Chemicals Private Limited | 19 May 1990 | Telangana | U55876TG1990PTC102192 | Amalgamated |  |
| 4 | Kaveriya Chemicals India Private Limited | 3 Jan 2013 | Gujarat | U10886GJ2013PTC147128 | Active |  |
| 5 | Kaveriya Chemicals India Private Limited | 21 Jun 1991 | Delhi | U70639DL1991PTC135620 | Under Liquidation |  |
| 6 | Sahyadriya Foods Private Limited | 8 Mar 1987 | Telangana | U58638TG1987PTC139867 | Strike Off | **Reason:** Kaveriya Chemicals Private Limited |

**Kaveriya Trading, 6 companies**  
Line under the heading: "5 share the exact name Kaveriya Trading Private Limited."

| # | Registered name | Incorporated | State | Company number | Status | Old name |
|---|---|---|---|---|---|---|
| 1 | Kaveriya Trading Private Limited | 2 Oct 2024 | Karnataka | U80190KA2024PTC165760 | Active |  |
| 2 | Kaveriya Trading Private Limited | 2 May 1993 | Uttar Pradesh | U36548UP1993PTC155348 | Active | Context: Rangoliya Steels Pvt Ltd |
| 3 | Kaveriya Trading Private Limited | 11 May 2019 | Maharashtra | U34950MH2019PTC101370 | Strike Off |  |
| 4 | Kaveriya Trading Private Limited | 8 Aug 2011 | Maharashtra | U66002MH2011PTC161650 | Under Liquidation |  |
| 5 | Kaveriya Trading Private Limited | 4 Apr 1985 | Karnataka | U50182KA1985PTC129592 | Strike Off |  |
| 6 | Kaveriya Trading India Private Limited | 25 Nov 2003 | Tamil Nadu | U63583TN2003PTC100274 | Strike Off |  |

**Kaveriya Electricals, 3 companies**  
Line under the heading: "2 share the exact name Kaveriya Electricals Private Limited."

| # | Registered name | Incorporated | State | Company number | Status | Old name |
|---|---|---|---|---|---|---|
| 1 | Kaveriya Electricals Limited | 17 Dec 2024 | Tamil Nadu | U52577TN2024PLC110412 | Active |  |
| 2 | Kaveriya Electricals Private Limited | 7 Sep 2022 | Uttar Pradesh | U96193UP2022PTC161239 | Active |  |
| 3 | Kaveriya Electricals Private Limited | 19 Sep 2013 | Delhi | U63232DL2013PTC153293 | Under Liquidation | Context: Orchidale Logistics Pvt Ltd |

**Kaveriya Foods, 3 companies**  
Line under the heading: "2 share the exact name Kaveriya Foods Private Limited."

| # | Registered name | Incorporated | State | Company number | Status | Old name |
|---|---|---|---|---|---|---|
| 1 | Kaveriya Foods Private Limited | 28 Sep 2020 | Karnataka | U93910KA2020PTC106165 | Active |  |
| 2 | Kaveriya Foods Private Limited | 16 Sep 2012 | Uttar Pradesh | U62755UP2012PTC104658 | Active |  |
| 3 | Kaveriya Foods Limited | 7 Nov 2023 | Gujarat | U86838GJ2023PLC122194 | Under Liquidation |  |

**Kaveriya Infra, 2 companies**

| # | Registered name | Incorporated | State | Company number | Status | Old name |
|---|---|---|---|---|---|---|
| 1 | Kaveriya Infra Private Limited | 26 Feb 2015 | Kerala | U35034KL2015PTC174939 | Under Liquidation |  |
| 2 | Kaveriya Infra India Private Limited | 13 Oct 2009 | Delhi | U42967DL2009PTC114248 | Active |  |

**Kaveriya Packaging, 2 companies**  
Line under the heading: "2 share the exact name Kaveriya Packaging India Private Limited."

| # | Registered name | Incorporated | State | Company number | Status | Old name |
|---|---|---|---|---|---|---|
| 1 | Kaveriya Packaging India Private Limited | 26 Dec 1995 | Telangana | U97756TG1995PTC164390 | Strike Off |  |
| 2 | Kaveriya Packaging India Private Limited | 20 Feb 1989 | Delhi | U97471DL1989PTC129044 | Under Liquidation |  |

**Kaveriya Software, 2 companies**  
Line under the heading: "2 share the exact name Kaveriya Software Private Limited."

| # | Registered name | Incorporated | State | Company number | Status | Old name |
|---|---|---|---|---|---|---|
| 1 | Kaveriya Software Private Limited | 24 Dec 2013 | Gujarat | U92650GJ2013PTC156307 | Active |  |
| 2 | Kaveriya Software Private Limited | 18 Mar 1989 | Gujarat | U90039GJ1989PTC135757 | Amalgamated |  |

**Kaveriya Steels, 2 companies**  
Line under the heading: "2 share the exact name Kaveriya Steels Private Limited."

| # | Registered name | Incorporated | State | Company number | Status | Old name |
|---|---|---|---|---|---|---|
| 1 | Kaveriya Steels Private Limited | 13 Oct 2007 | Uttar Pradesh | U47388UP2007PTC163294 | Amalgamated | Context: Harbourly Packaging Private Limited |
| 2 | Kaveriya Steels Private Limited | 24 Aug 1996 | Telangana | U73928TG1996PTC176035 | Amalgamated |  |

**Kaveriya Logistics, 1 company**

| # | Registered name | Incorporated | State | Company number | Status | Old name |
|---|---|---|---|---|---|---|
| 1 | Kaveriya Logistics Private Limited | 23 May 2023 | Rajasthan | U60724RJ2023PTC142470 | Amalgamated | Context: Manthan Infra Private Limited |

**Kaveriya Textiles, 1 company**

| # | Registered name | Incorporated | State | Company number | Status | Old name |
|---|---|---|---|---|---|---|
| 1 | Kaveriya Textiles Private Limited | 19 Feb 2017 | Rajasthan | U25734RJ2017PTC138634 | Active |  |

### 3a. Old-name search

- Search text: `harbourly electricals`
- Count: "7 companies"
- One line under it: "4 current-name matches · 3 previous-name matches"
- Rows 5 to 7 also say: "Another company has this name today".

| # | Registered name | Incorporated | State | Company number | Status | Old name |
|---|---|---|---|---|---|---|
| 1 | Harbourly Electricals Private Limited | 22 Sep 2019 | Rajasthan | U78609RJ2019PTC145210 | Active |  |
| 2 | Harbourly Electricals Limited | 4 Dec 2005 | Gujarat | U51316GJ2005PLC151786 | Active |  |
| 3 | Harbourly Electricals India Private Limited | 1 Aug 2006 | Maharashtra | U35672MH2006PTC114659 | Active |  |
| 4 | Harbourly Electricals India Limited | 1 Nov 1995 | West Bengal | U53661WB1995PLC121783 | Active |  |
| 5 | Vasundhra Healthcare Private Limited | 5 Oct 2019 | Kerala | U80635KL2019PTC169733 | Active | **Reason:** Harbourly Electricals Pvt Ltd |
| 6 | Manthan Logistics Private Limited | 23 Oct 1997 | Telangana | U16488TG1997PTC100685 | Active | **Reason:** Harbourly Electricals Private Limited |
| 7 | Yashodeep Foods Limited | 3 Jul 1990 | West Bengal | U24342WB1990PLC180556 | Under Liquidation | **Reason:** Harbourly Electricals Limited |

### 3b. Close company number

- Search text: `U16488TG1997PTC100686`
- Title: "No exact match found for this company number"
- Text: "Check the number, or see if this is the company you meant."
- Heading: "Possible match"
- Show the two numbers one above the other, lined up: "You typed U16488TG1997PTC10068**6**" and "This company U16488TG1997PTC10068**5**". Mark the last character of each with bold and a line under it, not by colour alone.
- Then the row. It never opens by itself.

| # | Registered name | Incorporated | State | Company number | Status | Old name |
|---|---|---|---|---|---|---|
| 1 | Manthan Logistics Private Limited | 23 Oct 1997 | Telangana | U16488TG1997PTC100685 | Active | Context: Harbourly Electricals Private Limited |

### 3c. Part of a company number

- Search text: `TG1997`
- Count: "4 companies"
- Heading: "Company numbers containing “TG1997”"
- Mark TG1997 inside each number, with bold, a line under it and colour.

| # | Registered name | Incorporated | State | Company number | Status | Old name |
|---|---|---|---|---|---|---|
| 1 | Manthan Logistics Private Limited | 23 Oct 1997 | Telangana | U16488TG1997PTC100685 | Active | Context: Harbourly Electricals Private Limited |
| 2 | Girnar Trading India Limited | 24 Mar 1997 | Telangana | U84345TG1997PLC146306 | Active |  |
| 3 | Udayan Textiles India Private Limited | 1 Mar 1997 | Telangana | U57887TG1997PTC111782 | Active |  |
| 4 | Parvatiya Packaging Private Limited | 23 Oct 1997 | Telangana | U21607TG1997PTC132743 | Under Liquidation |  |

### 3d. Company number too short

- Search text: `TG19`
- Title: "Type at least 5 characters of the company number"

### 3e. Exact company number

- Search text: `U16488TG1997PTC100685`
- Count: "1 company"
- **Decided:** say that it is an exact match. Heading: "Exact company number match". Mark the whole number in the row.
- **Decided:** it shows this one result and does not open by itself.

| # | Registered name | Incorporated | State | Company number | Status | Old name |
|---|---|---|---|---|---|---|
| 1 | Manthan Logistics Private Limited | 23 Oct 1997 | Telangana | U16488TG1997PTC100685 | Active | Context: Harbourly Electricals Private Limited |

### 3f. Several equally close company numbers

- **Decided:** cover this case, with clearly labelled fictional companies, in wireframes and test data only.
- **It cannot happen with the supplied data.** The two most similar company numbers are 5 mistakes apart, and a close match allows at most 2. It is here because a larger register could have it. All three companies below are **made up**, the same ones the search test uses. Label the drawing "Made-up companies". Never add them to the data.
- Search text: `U12345GA2020PTC123458`
- Title: "No exact match found for this company number"
- Text: "2 companies are equally close. Compare them with the number you have."
- Show the typed number once at the top. In each row, mark the characters that differ in the same way.
- Heading "Equally close": rows 1 and 2. They look the same. Never call one more likely. Their order is only Active first, then the newest, then company number.
- Heading "Less close": row 3.

| # | Registered name | Incorporated | State | Company number, difference in bold | Status |
|---|---|---|---|---|---|
| 1 | Moonlight Tiles Private Limited | 1 Feb 2020 | Goa | U12345GA2020PTC12345**7** | Active |
| 2 | Sunrise Boats Private Limited | 1 Jan 2020 | Goa | U12345GA2020PTC12345**6** | Active |
| 3 | Starfish Paints Private Limited | 1 Mar 2020 | Goa | U12345GA2020PTC1234**66** | Active |

### 3g. Nothing close to the company number

- Search text: `U99999ZZ2099PTC999999`
- Title: "No match found for this company number"
- Text: "Check the number, or search by company name."

### 4a. State and year disagree

- Search text: `manthan logistics kerala 1997`
- Count: "7 companies"
- Message: "None of them matches both Kerala and 1997." It speaks only of these results, because another company can match both.
- One line under it: "5 share the exact name Manthan Logistics Private Limited"
- **Decided:** both companies count as equal, and each row clearly says what it matches. Between equals, Active comes first, then the newest.

Heading: "Matches part of your search"

- Label on row 1: "Matches your search year, 1997"
- Label on row 2: "Matches your search state, Kerala"

| # | Registered name | Incorporated | State | Company number | Status | Old name |
|---|---|---|---|---|---|---|
| 1 | Manthan Logistics Private Limited | 23 Oct 1997 | Telangana | U16488TG1997PTC100685 | Active | Context: Harbourly Electricals Private Limited |
| 2 | Manthan Logistics Limited | 17 Feb 2018 | Kerala | U10105KL2018PLC137675 | Amalgamated |  |

Heading: "Other results" (no labels)

| # | Registered name | Incorporated | State | Company number | Status | Old name |
|---|---|---|---|---|---|---|
| 1 | Manthan Logistics Private Limited | 19 Nov 2006 | Rajasthan | U10578RJ2006PTC147813 | Active |  |
| 2 | Manthan Logistics Private Limited | 5 Dec 2000 | Telangana | U98736TG2000PTC157129 | Active | Context: Harbourly Trading Pvt Ltd |
| 3 | Manthan Logistics Private Limited | 25 Apr 1994 | Karnataka | U41667KA1994PTC104110 | Active |  |
| 4 | Manthan Logistics Private Limited | 7 Jan 2012 | Maharashtra | U36240MH2012PTC125756 | Amalgamated |  |
| 5 | Manthan Logistics India Private Limited | 11 Jun 2008 | Rajasthan | U42931RJ2008PTC175761 | Amalgamated |  |

### 4b. A year no company has

- Search text: `manthan logistics 2015`
- Count: "7 companies"
- Message: "None of them was incorporated in 2015."
- One line under it: "5 share the exact name Manthan Logistics Private Limited"
- No section headings.

| # | Registered name | Incorporated | State | Company number | Status | Old name |
|---|---|---|---|---|---|---|
| 1 | Manthan Logistics Private Limited | 19 Nov 2006 | Rajasthan | U10578RJ2006PTC147813 | Active |  |
| 2 | Manthan Logistics Private Limited | 5 Dec 2000 | Telangana | U98736TG2000PTC157129 | Active | Context: Harbourly Trading Pvt Ltd |
| 3 | Manthan Logistics Private Limited | 23 Oct 1997 | Telangana | U16488TG1997PTC100685 | Active | Context: Harbourly Electricals Private Limited |
| 4 | Manthan Logistics Private Limited | 25 Apr 1994 | Karnataka | U41667KA1994PTC104110 | Active |  |
| 5 | Manthan Logistics Limited | 17 Feb 2018 | Kerala | U10105KL2018PLC137675 | Amalgamated |  |
| 6 | Manthan Logistics Private Limited | 7 Jan 2012 | Maharashtra | U36240MH2012PTC125756 | Amalgamated |  |
| 7 | Manthan Logistics India Private Limited | 11 Jun 2008 | Rajasthan | U42931RJ2008PTC175761 | Amalgamated |  |

### 4c. A filter hides a relevant company

- Search text: `manthan logistics 2012`. Filter: State is Telangana, shown as a removable chip "Telangana".
- Count: "2 of 7 companies"
- **Decided:** say when filters hide a relevant company. Message: "1 company from 2012 is hidden by your filters." Beside the chip, a "Clear filters" link.
- One line under it: "5 companies in the full dataset share the exact name Manthan Logistics Private Limited"
- **Decided:** while a filter is on, this line names the full dataset, because the 5 does not change when a filter hides some of them.
- Other wordings, not drawn: "1 company in Kerala is hidden by your filters." and "1 company in Maharashtra from 2012 is hidden by your filters."

| # | Registered name | Incorporated | State | Company number | Status | Old name |
|---|---|---|---|---|---|---|
| 1 | Manthan Logistics Private Limited | 5 Dec 2000 | Telangana | U98736TG2000PTC157129 | Active | Context: Harbourly Trading Pvt Ltd |
| 2 | Manthan Logistics Private Limited | 23 Oct 1997 | Telangana | U16488TG1997PTC100685 | Active | Context: Harbourly Electricals Private Limited |

### 5a. Filters open

- Search text: `kaveriya`, with the results of screen 2c behind.
- State: Any, Delhi 4, Gujarat 4, Karnataka 3, Kerala 1, Maharashtra 2, Rajasthan 2, Tamil Nadu 2, Telangana 4, Uttar Pradesh 5, West Bengal 1.
- Status: Any, Active 12, Amalgamated 5, Strike Off 5, Under Liquidation 6.
- Both lists are alphabetical and keep their order when the counts change.
- Desktop: draw the State menu open. Mobile: a sheet from the bottom with both lists, a "Clear" button and a "Show 28 companies" button.

### 5b. Filters in use

- Search text: `kaveriya`. Filters: Uttar Pradesh and Active, each a removable chip, then "Clear filters".
- Count: "4 of 28 companies"
- Four groups of one company, in this order: Kaveriya Chemicals, Kaveriya Electricals, Kaveriya Foods, Kaveriya Trading. To keep it short, leave out group headings when every group has one company.

| # | Registered name | Incorporated | State | Company number | Status | Old name |
|---|---|---|---|---|---|---|
| 1 | Kaveriya Chemicals Private Limited | 8 Dec 2009 | Uttar Pradesh | U83575UP2009PTC143840 | Active |  |
| 2 | Kaveriya Electricals Private Limited | 7 Sep 2022 | Uttar Pradesh | U96193UP2022PTC161239 | Active |  |
| 3 | Kaveriya Foods Private Limited | 16 Sep 2012 | Uttar Pradesh | U62755UP2012PTC104658 | Active |  |
| 4 | Kaveriya Trading Private Limited | 2 May 1993 | Uttar Pradesh | U36548UP1993PTC155348 | Active | Context: Rangoliya Steels Pvt Ltd |

### 5c. Filters hide everything

- Search text: `jaldhara trading`. Filter: Kerala, as a removable chip.
- Title (**Decided**): "1 matching company is hidden by your filters". With more: "7 matching companies are hidden by your filters".
- The filters stay, with the chip "Kerala" and "Clear filters" beside it.

### 6a. Some words recognised

- Search text: `kaveriya agro`
- Title: "No company matches all of these words"
- Text: "Try one of these:"
- Buttons: "kaveriya, 28 companies" and "agro, 59 companies"

### 6b. Nothing recognised

- Search text: `asdfgh`
- Title: "No company found for “asdfgh”"
- List: "Check the spelling", "Try one main word from the name", "Try a previous name or the company number"

### 6c. One or two letters, nothing found

- Search text: `x`
- **Decided:** one or two letters look for exact and prefix matches only (a prefix is the start of a word). If nothing matches, the message is: "Try entering more of the company name"
- Draw only the message. When something matches, it looks like any other result page.

### 6d. Only words such as India or Private Limited

- Search text: `india`, `private limited` or `pvt ltd`
- Title: "Add a word from the company's name"

### 7a. Loading

- First visit: filled search box, "Searching…", and four grey row shapes.
- Later searches: draw screen 2a with the search box changed to `kaveriya`. The old results stay but are dimmed and still titled "7 companies for “manthan logistics 2012”", and the button says "Searching…".
- Opening a company dims the results in the same way. Screen readers hear "Opening…".

### 7b. The search fails

- Search text: `manthan logistics 2012`, still in the box.
- Title: "The search did not work"
- Text: "Your search is still here. Please try again."
- "Try again" repeats the same search, with its filters.
- A company page that cannot load says "This page did not load", "Please try again.", with a "Try again" button.

### 8a. Company page

- Link at the top: "Back to results for “manthan logistics 2012”"
- Title: "Manthan Logistics Private Limited"
- Facts, in this order: Incorporated 23 Oct 1997; State Telangana; Company number U16488TG1997PTC100685, with a "Copy" button (named "Copy company number" for screen readers); Status Active; Paid-up capital ₹4,29,00,000.
- Note: "This company is fictional."
- **Decided:** copying is confirmed. The words "Company number copied" appear under the number, and are announced by screen readers. Their space is always reserved, so nothing on the page moves. Copying again announces again. If copying fails: "Could not copy. Select the number and copy it."
- Section "Previous name": "Harbourly Electricals Private Limited", then "Another company has this name today:" and this row:

| # | Registered name | Incorporated | State | Company number | Status | Old name |
|---|---|---|---|---|---|---|
| 1 | Harbourly Electricals Private Limited | 22 Sep 2019 | Rajasthan | U78609RJ2019PTC145210 | Active |  |

- Section "4 other companies have exactly this name":

| # | Registered name | Incorporated | State | Company number | Status | Old name |
|---|---|---|---|---|---|---|
| 1 | Manthan Logistics Private Limited | 7 Jan 2012 | Maharashtra | U36240MH2012PTC125756 | Amalgamated |  |
| 2 | Manthan Logistics Private Limited | 19 Nov 2006 | Rajasthan | U10578RJ2006PTC147813 | Active |  |
| 3 | Manthan Logistics Private Limited | 5 Dec 2000 | Telangana | U98736TG2000PTC157129 | Active | Context: Harbourly Trading Pvt Ltd |
| 4 | Manthan Logistics Private Limited | 25 Apr 1994 | Karnataka | U41667KA1994PTC104110 | Active |  |

### 8b. Unknown company

- Title: "Company not found"
- Text: "There is no company or page at this address."
- Button: "Search companies"

### 9. Search box and row states

One sheet showing the parts, not whole pages.

- Nothing typed, or only symbols: "Type a company name or number"
- Over 200 characters or 20 words: title "Use a shorter search", text "Up to 20 words and 200 characters."
- The typed text always stays in the box.
- Search box: normal, focused, with an error.
- Result row: normal, pointer over it, keyboard focus. Show one row with an old name as context and one with it as the reason.

### 10a. Only a state typed

- Search text: `kerala`
- **Decided:** a state or year typed alone lists the matching companies.
- Count: "52 companies in Kerala"
- One line under it: "Add part of a company name to narrow the list."
- One plain list without groups: Active first, then the newest. No match labels, because every row matches.
- **On mobile (Decided):** show all 52 in one scrolling list, without pages or a "show more" button. The count and "Filters" line sticks to the top, as described in section 2. Each row is about 105 to 125 tall, so the page is roughly 5,500 to 6,000 long, or about 7 phone screens. These are estimates.
- **To save drawing time:** draw rows 1 to 10, then the note "42 more rows, same style", then the footer. All 52 are listed at the end of this file.

### 10b. Only a year typed

- Search text: `2012`
- Count: "15 companies incorporated in 2012"
- Same line, order and layout as 10a. Draw all 15.

| # | Registered name | Incorporated | State | Company number | Status | Old name |
|---|---|---|---|---|---|---|
| 1 | Yashodeep Agro Limited | 17 Oct 2012 | Tamil Nadu | U54185TN2012PLC152745 | Active |  |
| 2 | Yashodeep Packaging Limited | 25 Sep 2012 | Gujarat | U17533GJ2012PLC134113 | Active |  |
| 3 | Kaveriya Foods Private Limited | 16 Sep 2012 | Uttar Pradesh | U62755UP2012PTC104658 | Active |  |
| 4 | Chandika Logistics Limited | 8 Jul 2012 | West Bengal | U55625WB2012PLC171651 | Active |  |
| 5 | Girnar Infra Private Limited | 22 Jun 2012 | Kerala | U67470KL2012PTC111371 | Active |  |
| 6 | Yashodeep Infra India Limited | 23 Jan 2012 | Delhi | U82332DL2012PLC122879 | Active |  |
| 7 | Zephyrus Infra Private Limited | 10 Jan 2012 | Maharashtra | U96459MH2012PTC137538 | Active |  |
| 8 | Harbourly Steels India Private Limited | 24 Oct 2012 | Uttar Pradesh | U38445UP2012PTC108220 | Amalgamated |  |
| 9 | Devgiri Trading India Private Limited | 21 Sep 2012 | Gujarat | U72894GJ2012PTC144251 | Strike Off |  |
| 10 | Orchidale Steels Private Limited | 18 Jun 2012 | Gujarat | U75793GJ2012PTC153156 | Amalgamated |  |
| 11 | Lotusfield Foods Private Limited | 21 May 2012 | Gujarat | U41312GJ2012PTC172336 | Under Liquidation | Context: Udayan Electricals Private Limited |
| 12 | Bluepeak Software Private Limited | 17 May 2012 | Tamil Nadu | U50097TN2012PTC108357 | Amalgamated |  |
| 13 | Orchidale Electricals Private Limited | 19 Apr 2012 | Uttar Pradesh | U93599UP2012PTC129181 | Strike Off |  |
| 14 | Udayan Packaging Private Limited | 28 Feb 2012 | Gujarat | U60065GJ2012PTC149868 | Under Liquidation | Context: Lotusfield Healthcare Pvt Ltd |
| 15 | Manthan Logistics Private Limited | 7 Jan 2012 | Maharashtra | U36240MH2012PTC125756 | Amalgamated |  |

### 10c. No company fits the state and year

- Search text: `kerala 1988`
- Title: "No company matches both Kerala and 1988"
- Text: "Try one of these:"
- Buttons: "kerala, 52 companies" and "1988, 15 companies"
- Same layout as 6a.

## 4. Behaviour approved by the user on 27 Dec 2026

1. An exact company number shows one result and does not open by itself (3e).
2. One choice per filter (5a).
3. The mobile page for `kaveriya` keeps all 28 companies (2c).
4. Long lists such as `kerala` show every company, without pages (10a).
5. Only symbols act like an empty search (9).

## 5. All 52 companies for `kerala`, in order

| # | Registered name | Incorporated | State | Company number | Status | Old name |
|---|---|---|---|---|---|---|
| 1 | Zephyrus Steels Private Limited | 14 Sep 2024 | Kerala | U67848KL2024PTC159732 | Active |  |
| 2 | Udayan Electricals India Private Limited | 26 Mar 2023 | Kerala | U56357KL2023PTC110001 | Active |  |
| 3 | Udayan Healthcare Private Limited | 17 Dec 2022 | Kerala | U77644KL2022PTC152334 | Active |  |
| 4 | Indrayani Electricals India Private Limited | 17 Nov 2020 | Kerala | U13967KL2020PTC130962 | Active |  |
| 5 | Vasundhra Healthcare Private Limited | 5 Oct 2019 | Kerala | U80635KL2019PTC169733 | Active | Context: Harbourly Electricals Pvt Ltd |
| 6 | Indrayani Chemicals India Private Limited | 28 Aug 2019 | Kerala | U25393KL2019PTC110686 | Active |  |
| 7 | Jaldhara Textiles Private Limited | 25 Oct 2017 | Kerala | U48920KL2017PTC144662 | Active |  |
| 8 | Bluepeak Steels Private Limited | 13 Jun 2017 | Kerala | U83181KL2017PTC178912 | Active |  |
| 9 | Westbrooke Foods Private Limited | 23 Mar 2017 | Kerala | U42723KL2017PTC114385 | Active | Context: Vasundhra Healthcare Private Limited |
| 10 | Quillon Trading Limited | 6 Oct 2015 | Kerala | U18201KL2015PLC112193 | Active |  |
| 11 | Girnar Infra Private Limited | 22 Jun 2012 | Kerala | U67470KL2012PTC111371 | Active |  |
| 12 | Falconry Logistics India Private Limited | 22 Nov 2011 | Kerala | U28442KL2011PTC148635 | Active |  |
| 13 | Rangoliya Textiles Private Limited | 25 Oct 2011 | Kerala | U96730KL2011PTC162335 | Active |  |
| 14 | Tarangini Chemicals (India) Private Limited | 28 Apr 2009 | Kerala | U73577KL2009PTC120961 | Active |  |
| 15 | Westbrooke Chemicals Private Limited | 10 May 2008 | Kerala | U59879KL2008PTC171514 | Active |  |
| 16 | Vasundhra Chemicals Private Limited | 18 Aug 2007 | Kerala | U84360KL2007PTC165897 | Active |  |
| 17 | Chandika Electricals Private Limited | 6 Sep 2005 | Kerala | U48506KL2005PTC158088 | Active |  |
| 18 | Tarangini Chemicals Limited | 6 Jul 2005 | Kerala | U78103KL2005PLC104247 | Active |  |
| 19 | Udayan Agro Private Limited | 7 Jun 2003 | Kerala | U80484KL2003PTC175076 | Active |  |
| 20 | Sahyadriya Agro Limited | 8 Jul 2000 | Kerala | U67253KL2000PLC174802 | Active |  |
| 21 | Yashodeep Electricals India Private Limited | 6 Nov 1999 | Kerala | U59258KL1999PTC150142 | Active |  |
| 22 | Falconry Trading Private Limited | 13 Sep 1999 | Kerala | U68226KL1999PTC159321 | Active |  |
| 23 | Aarohan Packaging India Limited | 8 Aug 1999 | Kerala | U84305KL1999PLC108905 | Active |  |
| 24 | Falconry Infra India Limited | 24 Apr 1999 | Kerala | U61553KL1999PLC166719 | Active |  |
| 25 | Manthan Infra Private Limited | 12 Dec 1998 | Kerala | U70324KL1998PTC122057 | Active | Context: Quillon Trading Pvt Ltd |
| 26 | Orchidale Infra Private Limited | 8 Jun 1997 | Kerala | U15596KL1997PTC121646 | Active |  |
| 27 | Parvatiya Electricals India Limited | 14 Jul 1991 | Kerala | U31544KL1991PLC164801 | Active |  |
| 28 | Bluepeak Software India Private Limited | 20 Apr 1989 | Kerala | U33447KL1989PTC101507 | Active |  |
| 29 | Westbrooke Packaging Private Limited | 27 Oct 1986 | Kerala | U23400KL1986PTC139730 | Active |  |
| 30 | Tarangini Foods Limited | 15 Nov 2024 | Kerala | U79644KL2024PLC123290 | Strike Off |  |
| 31 | Orchidale Electricals India Limited | 21 Feb 2024 | Kerala | U35223KL2024PLC106439 | Amalgamated |  |
| 32 | Vasundhra Software Private Limited | 14 Oct 2021 | Kerala | U10324KL2021PTC125208 | Amalgamated |  |
| 33 | Lotusfield Steels Limited | 18 Aug 2021 | Kerala | U81194KL2021PLC166171 | Amalgamated |  |
| 34 | Everline Textiles India Private Limited | 4 Apr 2018 | Kerala | U61171KL2018PTC156718 | Amalgamated |  |
| 35 | Manthan Logistics Limited | 17 Feb 2018 | Kerala | U10105KL2018PLC137675 | Amalgamated |  |
| 36 | Bluepeak Trading India Private Limited | 27 Mar 2017 | Kerala | U82471KL2017PTC178090 | Under Liquidation |  |
| 37 | Kaveriya Infra Private Limited | 26 Feb 2015 | Kerala | U35034KL2015PTC174939 | Under Liquidation |  |
| 38 | Girnar Textiles Private Limited | 17 Feb 2015 | Kerala | U83978KL2015PTC168774 | Strike Off |  |
| 39 | Vasundhra Healthcare Private Limited | 28 Jul 2013 | Kerala | U69439KL2013PTC117536 | Under Liquidation |  |
| 40 | Parvatiya Trading Private Limited | 19 Oct 2011 | Kerala | U77445KL2011PTC134935 | Amalgamated |  |
| 41 | Yashodeep Chemicals Private Limited | 21 Dec 2008 | Kerala | U95885KL2008PTC102329 | Amalgamated |  |
| 42 | Manthan Agro India Private Limited | 11 Feb 2000 | Kerala | U34593KL2000PTC177268 | Strike Off |  |
| 43 | Manthan Textiles India Private Limited | 2 Jan 2000 | Kerala | U56060KL2000PTC130277 | Amalgamated |  |
| 44 | Girnar Software Private Limited | 23 Dec 1998 | Kerala | U53223KL1998PTC139182 | Strike Off |  |
| 45 | Aarohan Electricals India Limited | 26 Aug 1994 | Kerala | U49302KL1994PLC166445 | Amalgamated |  |
| 46 | Bluepeak Agro Limited | 28 Nov 1992 | Kerala | U75012KL1992PLC179597 | Amalgamated |  |
| 47 | Udayan Chemicals Private Limited | 24 May 1992 | Kerala | U59778KL1992PTC131373 | Amalgamated |  |
| 48 | Orchidale Packaging Private Limited | 16 Jun 1990 | Kerala | U37637KL1990PTC146169 | Under Liquidation |  |
| 49 | Parvatiya Foods Limited | 17 Mar 1990 | Kerala | U82483KL1990PLC168637 | Under Liquidation |  |
| 50 | Vasundhra Infra Private Limited | 12 Feb 1989 | Kerala | U54583KL1989PTC164527 | Strike Off |  |
| 51 | Indrayani Healthcare Private Limited | 19 Dec 1987 | Kerala | U85430KL1987PTC142059 | Amalgamated | Context: Quillon Textiles Private Limited |
| 52 | Zephyrus Trading Private Limited | 20 Sep 1986 | Kerala | U47141KL1986PTC118769 | Strike Off |  |
