# Lithuanian math curriculum, grades 1-4

Source: Matematikos bendroji programa (updated general programme, mandatory since 2023-09),
https://www.emokykla.lt/bendrosios-programos/visos-bendrosios-programos/5 - "Mokymo(si) turinys".

Four content strands: Skaičiai ir skaičiavimai, Modeliai ir sąryšiai, Geometrija ir matavimai, Duomenys ir tikimybės.
"Algoritmai ir programavimas" is only taught in math class when there is no separate IT lesson - out of scope.

## 1 klasė
- Numbers 0-100: count forward/back, digit vs number, number line, read/write/compare, signs =, ≠, <, >
- Addition/subtraction: mental strategies within 20 (make 10, crossing ten), a+0, a-0, relation a-b=c => c+b=a
- Within 100: 2-digit ± 1-digit and 2-digit ± 2-digit without crossing 100; tens+ones decomposition
- Brackets; missing number (□ + 3 = 7); one-step word problems (how many altogether, left, how many fewer)
- Money: euro coins/notes, compare prices, total price within 1 €
- Patterns: ABAB, AABAAB; number sequences step 1, 2, 3, 5, 10
- Measurement: kg, time in whole hours (analog + digital, 12/24h), cm and m
- Position words (left/right, above/below...), point, line, ray, segment
- Data: pictograms and bar charts (1 symbol = 1)

## 2 klasė
- Numbers 0-1000: hundreds/tens/ones, expanded form, compare
- Addition/subtraction within 1000 crossing ten and hundred; mental with round tens/hundreds; 1-2 step word problems
- Multiplication/division introduced: equal groups, arrays, 10x10 table, a·1, a:1, a·0, 0:a, commutativity
- Even/odd; two-operation expressions and order of operations; true/false equalities and inequalities
- Parts: half, third, quarter, eighth (no fraction notation yet)
- Money: same sum with different coins, 50 ct = half a euro, price up/down, discount
- Sequences of 3-4 repeating items; arithmetic (+n) and geometric (×n) number sequences
- Measurement: g, kg, t; time to the minute (several ways to say it); °C; mm, cm, m, km; area in squares; l, ml
- Symmetry axis; polygons (sides = vertices = angles), regular polygons; true/false statements
- 3D shapes: cube, cuboid, cone, cylinder, sphere
- Data: frequency tables, bar charts where one unit = 2, 5, 10

## 3 klasė
- Numbers 0-10 000: words, digits, expanded form, compare, round
- Estimation by rounding; multiply/divide round tens/hundreds/thousands
- 2-4 digit number × or : 1-digit number; division with remainder
- Brackets in two-step expressions; multi-step word problems with unit conversion
- Fractions m/n (m ≤ n, n = 2..10, 100): numerator, denominator, number line, compare same denominator/numerator, 0/n, n/n, equivalent (1/2 = 2/4); part-of-whole problems
- Equations with one operation (x − 5 = 2), fact families (2+3=5, 3+2=5, 5−2=3, 5−3=2); letter expressions with a given value
- Time: timetable, calendar, seconds, h/min/s conversions, 1/4 h = 15 min
- Length: dm, perimeter of polygons, unit conversions
- Angles (right, acute, obtuse), parallel/perpendicular lines, square, rectangle, circle (center, radius, diameter)
- Reflection symmetry, translation; cube/cuboid/prism/pyramid: vertices, edges, faces, nets
- Bar charts with scale ≠ 1; likelihood words (impossible, unlikely, likely, certain)

## 4 klasė
- Numbers 0-1 000 000: thousands/millions abbreviations, words, expanded form, round, compare
- Column addition/subtraction, multiplication by a 2-digit number; multi-step word problems with brackets, extracting needed data
- Fractions: natural number as n/1, mixed numbers (read, compare, round); m/10, m/100, m/1000 as decimals; 1,5 € = 1,50 €
- Add/subtract fractions with same denominator (sum ≤ 1), mixed numbers, decimals with 1-2 decimal places
- Money with decimals: compare, add, subtract, budgeting decisions
- Sequences of fractions/decimals, growing patterns, merged sequences (1, 90, 3, 80, 5, 70)
- Simple equations from word problems; letter expressions
- Scales/instruments; speed, distance, time (km/h, m/min, m/s)
- Area: cm², m², rectangle/square and composite shapes; volume by unit cubes, cm³, m³
- Coordinates (letter+number, number pairs from bottom-left), compass directions, 90° rotation
- Triangles: scalene/isosceles/equilateral, acute/right/obtuse; congruent figures; 3D shapes and nets
- Line and pie charts; probability of outcomes (coin, die, spinner) as a number in [0; 1]

## What MateMoku v1 covers

v1 covers only the number strands (Skaičiai ir skaičiavimai, numeric parts of Modeliai ir sąryšiai).
Geometry, measurement, time, data and probability are planned for v2.
Every topic has 5 levels of increasing difficulty plus a mixed practice topic per grade.
Topic ids map to generators in `src/game/gen/grade{1-4}.ts`.

| Grade | Topics |
|---|---|
| 1 | counting to 20, comparing (<, >, =), addition/subtraction to 10 and 20 (crossing ten), missing number, tens and ones, +/− to 100, number sequences, money (ct, 1 €), word problems |
| 2 | numbers to 1 000, +/− to 1 000, multiplication table, division, even/odd, order of operations, half/third/quarter/eighth, euros and cents, sequences (+n, ×n), word problems |
| 3 | numbers to 10 000, rounding and estimation, round-number ×/:, × and : by one digit, division with remainder, brackets, fractions, fraction of a number, equations, letter expressions, multi-step word problems |
| 4 | numbers to 1 000 000 (tūkst.), rounding, column +/−, × by two digits, division, mixed numbers, adding fractions (same denominator), decimals, money with decimals, equations, sequences (decimals, fractions, merged), word problems with extra data |
