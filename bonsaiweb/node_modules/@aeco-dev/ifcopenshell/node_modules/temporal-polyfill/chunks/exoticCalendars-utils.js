import { isoEpochFirstLeapYear, computeIsoFieldsFromParts, isoPartsToEpochDays, milliInUtcDay, computeIsoMonthCodeParts, computeIsoInLeapYear, isoMonthsInYear, computeIsoDaysInMonth, computeIsoDaysInYear, addIsoMonths, diffIsoMonthSlots, computeIsoYearMonthFieldsForMonthDay, bindArgs, memoize, isoDateToEpochMilli, epochMilliToIsoDateTime, diffEpochMilliDays, compareNumbers, throwRangeError, outOfBoundsDate, maxMilli, monthToMonthCodeNumber, monthCodeNumberToMonth, formatEpochMilliToPartsRecord, isoEpochOriginYear, RawDateTimeFormat, utcTimeZoneId, isoDateToEpochDays, epochDaysToIsoDate, noop } from "./internal.js";

function createGregoryAlignedCalendar(config) {
  const isoYearOffset = config.ue || 0;
  function calendarYearToIsoYear(year) {
    return year - isoYearOffset;
  }
  function isoYearToCalendarYear(year) {
    return year + isoYearOffset;
  }
  return {
    k: config.k,
    te: isoEpochFirstLeapYear + isoYearOffset,
    je: config.je,
    ae(isoDate) {
      return {
        ...isoDate,
        year: isoYearToCalendarYear(isoDate.year)
      };
    },
    de(year, month, day) {
      return computeIsoFieldsFromParts(calendarYearToIsoYear(year), month, day);
    },
    pe(year, month, day) {
      return isoPartsToEpochDays(calendarYearToIsoYear(year), month, day) * milliInUtcDay;
    },
    L(_year, month) {
      return computeIsoMonthCodeParts(month);
    },
    u(monthCodeNumber, isLeapMonth) {
      const yearMonth = computeIsoYearMonthFieldsForMonthDay(monthCodeNumber, isLeapMonth);
      return yearMonth && {
        year: isoYearToCalendarYear(yearMonth.year),
        month: yearMonth.month
      };
    },
    p(year) {
      return computeIsoInLeapYear(calendarYearToIsoYear(year));
    },
    j() {
      return isoMonthsInYear;
    },
    o(year, month) {
      return computeIsoDaysInMonth(calendarYearToIsoYear(year), month);
    },
    i(year) {
      return computeIsoDaysInYear(calendarYearToIsoYear(year));
    },
    q() {},
    h(isoDate) {
      return config.h?.(isoDate, isoYearToCalendarYear(isoDate.year)) || {};
    },
    ne(year, month, monthDelta) {
      const yearMonth = addIsoMonths(calendarYearToIsoYear(year), month, monthDelta);
      return {
        year: isoYearToCalendarYear(yearMonth.year),
        month: yearMonth.month
      };
    },
    he(year0, month0, year1, month1) {
      return diffIsoMonthSlots(calendarYearToIsoYear(year0), month0, calendarYearToIsoYear(year1), month1);
    }
  };
}

function createIntlScrapedCalendar(normCalendarId, config) {
  const intlData = createIntlScrapedCalendarData(normCalendarId);
  return {
    l: config.l,
    R: config.R,
    O: config.O,
    ae: intlData.ke,
    de: bindArgs(computeIsoFieldsFromIntlParts, intlData),
    pe: bindArgs(computeIntlEpochMilli, intlData),
    L: bindArgs(computeIntlMonthCodeParts, intlData, config.l),
    u: bindArgs(computeIntlYearMonthFieldsForMonthDay, intlData, config.l, config.ye),
    p: bindArgs(computeIntlInLeapYear, intlData, config.l),
    j: bindArgs(computeIntlMonthsInYear, intlData),
    o: bindArgs(computeIntlDaysInMonth, intlData),
    i: bindArgs(computeIntlDaysInYear, intlData),
    q: bindArgs(computeIntlLeapMonth, intlData, config.l),
    ne: bindArgs(addIntlMonths, intlData),
    he: bindArgs(diffIntlMonthSlots, intlData)
  };
}

function createIntlScrapedCalendarData(normCalendarId) {
  const intlFormat = new RawDateTimeFormat("en-u-hc-h23", {
    calendar: normCalendarId,
    timeZone: utcTimeZoneId,
    era: "short",
    year: "numeric",
    month: "short",
    day: "numeric"
  });
  function rawEpochMilliToIntlFields(epochMilli) {
    return intlParts = formatEpochMilliToPartsRecord(intlFormat, epochMilli), {
      year: parseInt(intlParts.relatedYear || intlParts.year),
      month: 0,
      Be: intlParts.month,
      day: parseInt(intlParts.day)
    };
    var intlParts;
  }
  const queryYearData = (epochMilliToIntlFields => {
    const yearCorrection = epochMilliToIntlFields(0).year - isoEpochOriginYear;
    return memoize(function(year) {
      let epochMilli = isoPartsToEpochDays(year - yearCorrection) * milliInUtcDay;
      let intlFields;
      let iterations = 0;
      const millisReversed = [];
      const monthStringsReversed = [];
      do {
        epochMilli += 400 * milliInUtcDay;
      } while ((intlFields = epochMilliToIntlFields(epochMilli)).year <= year);
      do {
        epochMilli += (1 - intlFields.day) * milliInUtcDay, intlFields.year === year && (millisReversed.push(epochMilli), 
        monthStringsReversed.push(intlFields.Be)), epochMilli -= milliInUtcDay, 
        (++iterations > 500 || epochMilli < -maxMilli) && throwRangeError();
      } while ((intlFields = epochMilliToIntlFields(epochMilli)).year >= year);
      return {
        U: millisReversed.reverse(),
        ve: monthStringsReversed.reverse()
      };
    });
  })(rawEpochMilliToIntlFields);
  const queryFields = ((epochMilliToIntlFields, queryYearData) => memoize(isoDate => {
    const epochMilli = isoDateToEpochMilli(isoDate);
    const intlFields = epochMilliToIntlFields(epochMilli);
    return {
      ...intlFields,
      month: computeIntlMonthIndex(queryYearData, intlFields.year, epochMilli)
    };
  }, WeakMap))(rawEpochMilliToIntlFields, queryYearData);
  return {
    ke: queryFields,
    J: queryYearData
  };
}

function computeIsoFieldsFromIntlParts(intlData, year, month, day) {
  return epochMilliToIsoDateTime(computeIntlEpochMilli(intlData, year, month, day));
}

function computeIntlEpochMilli(intlData, year, month = 1, day = 1) {
  return intlData.J(year).U[month - 1] + (day - 1) * milliInUtcDay;
}

function computeIntlMonthCodeParts(intlData, leapMonthMeta, year, month) {
  const leapMonth = computeIntlLeapMonth(intlData, leapMonthMeta, year);
  return [ monthToMonthCodeNumber(month, leapMonth), leapMonth === month ];
}

function computeIntlLeapMonth(intlData, leapMonthMeta, year) {
  if (void 0 === leapMonthMeta) {
    return;
  }
  const currentMonthStrings = intlData.J(year).ve;
  if (currentMonthStrings.length <= 12) {
    return;
  }
  if (leapMonthMeta < 0) {
    return -leapMonthMeta;
  }
  for (let i = 1; i < currentMonthStrings.length; i++) {
    if (currentMonthStrings[i] === currentMonthStrings[i - 1]) {
      return i + 1;
    }
  }
  for (let i = 0; i < currentMonthStrings.length; i++) {
    if (/bis$/i.test(currentMonthStrings[i])) {
      return i + 1;
    }
  }
  const prevMonthStrings = intlData.J(year - 1).ve;
  for (let i = 0; i < currentMonthStrings.length; i++) {
    if (currentMonthStrings[i] !== prevMonthStrings[i]) {
      return i + 1;
    }
  }
}

function computeIntlInLeapYear(intlData, leapMonthMeta, year) {
  if (void 0 !== leapMonthMeta) {
    return computeIntlMonthsInYear(intlData, year) > 12;
  }
  const daysInYear = computeIntlDaysInYear(intlData, year);
  return daysInYear > computeIntlDaysInYear(intlData, year - 1) || daysInYear > computeIntlDaysInYear(intlData, year + 1);
}

function computeIntlDaysInYear(intlData, year) {
  const milli = computeIntlEpochMilli(intlData, year);
  const milliNext = computeIntlEpochMilli(intlData, year + 1);
  return diffEpochMilliDays(milli, milliNext);
}

function computeIntlDaysInMonth(intlData, year, month) {
  const {U: monthEpochMillis} = intlData.J(year);
  let nextMonth = month + 1;
  let nextMonthEpochMilli = monthEpochMillis;
  return nextMonth > monthEpochMillis.length && (nextMonth = 1, nextMonthEpochMilli = intlData.J(year + 1).U), 
  diffEpochMilliDays(monthEpochMillis[month - 1], nextMonthEpochMilli[nextMonth - 1]);
}

function computeIntlMonthsInYear(intlData, year) {
  return intlData.J(year).U.length;
}

function computeIntlYearMonthFieldsForMonthDay(intlData, leapMonthMeta, getMonthDaySearchStartYear, monthCodeNumber, isLeapMonth, day) {
  const startIsoYear = getMonthDaySearchStartYear?.(monthCodeNumber, isLeapMonth, day) || isoEpochFirstLeapYear;
  const startCalendarDateFields = intlData.ke({
    year: startIsoYear,
    month: isoMonthsInYear,
    day: 31
  });
  let {year: startYear, month: startMonth, day: startDay} = startCalendarDateFields;
  const startYearLeapMonth = computeIntlLeapMonth(intlData, leapMonthMeta, startYear);
  const startMonthCodeNumber = monthToMonthCodeNumber(startMonth, startYearLeapMonth);
  const startMonthIsLeap = startMonth === startYearLeapMonth;
  1 === (compareNumbers(monthCodeNumber, startMonthCodeNumber) || compareNumbers(Number(isLeapMonth), Number(startMonthIsLeap)) || compareNumbers(day, startDay)) && startYear--;
  for (let yearMove = 0; yearMove < 100; yearMove++) {
    const tryYear = startYear - yearMove;
    const tryLeapMonth = computeIntlLeapMonth(intlData, leapMonthMeta, tryYear);
    const tryMonth = monthCodeNumberToMonth(monthCodeNumber, isLeapMonth, tryLeapMonth);
    if (isLeapMonth === (tryMonth === tryLeapMonth) && day <= computeIntlDaysInMonth(intlData, tryYear, tryMonth)) {
      return {
        year: tryYear,
        month: tryMonth
      };
    }
  }
}

function addIntlMonths(intlData, year, month, monthDelta) {
  if (monthDelta) {
    if (Number.isSafeInteger(month += monthDelta) || throwRangeError(outOfBoundsDate), 
    monthDelta < 0) {
      for (;month < 1; ) {
        month += computeIntlMonthsInYear(intlData, --year);
      }
    } else {
      let monthsInYear;
      for (;month > (monthsInYear = computeIntlMonthsInYear(intlData, year)); ) {
        month -= monthsInYear, year++;
      }
    }
  }
  return {
    year: year,
    month: month
  };
}

function diffIntlMonthSlots(intlData, year0, month0, year1, month1) {
  const cmp = compareNumbers(year0, year1) || compareNumbers(month0, month1);
  if (!cmp) {
    return 0;
  }
  if (year0 === year1) {
    return month1 - month0;
  }
  if (cmp < 0) {
    let months = computeIntlMonthsInYear(intlData, year0) - month0 + month1;
    for (let year = year0 + 1; year < year1; year++) {
      months += computeIntlMonthsInYear(intlData, year);
    }
    return months;
  }
  return -diffIntlMonthSlots(intlData, year1, month1, year0, month0);
}

function computeIntlMonthIndex(queryYearData, year, epochMilli) {
  const {U: monthEpochMillis} = queryYearData(year);
  for (let i = monthEpochMillis.length - 1; i >= 0; i--) {
    if (epochMilli >= monthEpochMillis[i]) {
      return i + 1;
    }
  }
  throwRangeError();
}

const unixEpochJulianDay = 2440588;

function createArithmeticCalendar(ops) {
  const monthDayReferenceDate = ops.G(2441683);
  const fromIsoDate = memoize(isoDate => ops.G(isoDateToEpochDays(isoDate) + 2440588), WeakMap);
  function computeDefaultMonthCodeParts(year, month) {
    const leapMonth = ops.q?.(year);
    return [ monthToMonthCodeNumber(month, leapMonth), month === leapMonth ];
  }
  return {
    k: ops.k,
    l: ops.l,
    R: ops.R,
    O: ops.O,
    te: ops.te,
    $: ops.$,
    fe: ops.fe,
    ae: fromIsoDate,
    de(year, month, day) {
      return epochDaysToIsoDate(ops.K(year, month, day) - 2440588);
    },
    pe(year, month = 1, day = 1) {
      return (ops.K(year, month, day) - 2440588) * milliInUtcDay;
    },
    L(year, month) {
      return (ops.L || computeDefaultMonthCodeParts)(year, month);
    },
    u(monthCodeNumber, isLeapMonth, day) {
      return ops.u?.(monthCodeNumber, isLeapMonth, day) || ((monthCodeNumber, isLeapMonth, day) => {
        isLeapMonth = Boolean(isLeapMonth);
        let referenceYear = ops.te || monthDayReferenceDate.year;
        const [referenceMonthCodeNumber, referenceIsLeapMonth] = computeDefaultMonthCodeParts(monthDayReferenceDate.year, monthDayReferenceDate.month);
        1 === (compareNumbers(monthCodeNumber, referenceMonthCodeNumber) || compareNumbers(Number(isLeapMonth), Number(referenceIsLeapMonth)) || compareNumbers(day, monthDayReferenceDate.day)) && referenceYear--;
        for (let yearDelta = 0; yearDelta < 100; yearDelta++) {
          for (const year of [ referenceYear - yearDelta, referenceYear + yearDelta ]) {
            const leapMonth = ops.q?.(year);
            const month = monthCodeNumberToMonth(monthCodeNumber, isLeapMonth, leapMonth);
            if (month <= ops.j(year) && isLeapMonth === (month === leapMonth) && day <= ops.o(year, month)) {
              return {
                year: year,
                month: month
              };
            }
          }
        }
      })(monthCodeNumber, isLeapMonth, day);
    },
    p: ops.p,
    j: ops.j,
    o: ops.o,
    i: ops.i,
    q: ops.q || noop,
    h(isoDate) {
      const parts = fromIsoDate(isoDate);
      return ops.h ? ops.h(parts) : {
        era: parts.era,
        eraYear: parts.eraYear
      };
    },
    ne(year, month, monthDelta) {
      return ((computeMonthsInYear, year, month, monthDelta) => {
        if (monthDelta) {
          if (Number.isSafeInteger(month += monthDelta) || throwRangeError(outOfBoundsDate), 
          monthDelta < 0) {
            for (;month < 1; ) {
              month += computeMonthsInYear(--year);
            }
          } else {
            let monthsInYear;
            for (;month > (monthsInYear = computeMonthsInYear(year)); ) {
              month -= monthsInYear, year++;
            }
          }
        }
        return {
          year: year,
          month: month
        };
      })(ops.j, year, month, monthDelta);
    },
    he(year0, month0, year1, month1) {
      return diffArithmeticMonthSlots(ops.j, year0, month0, year1, month1);
    }
  };
}

function diffArithmeticMonthSlots(computeMonthsInYear, year0, month0, year1, month1) {
  const cmp = compareNumbers(year0, year1) || compareNumbers(month0, month1);
  if (!cmp) {
    return 0;
  }
  if (year0 === year1) {
    return month1 - month0;
  }
  if (cmp < 0) {
    let months = computeMonthsInYear(year0) - month0 + month1;
    for (let year = year0 + 1; year < year1; year++) {
      months += computeMonthsInYear(year);
    }
    return months;
  }
  return -diffArithmeticMonthSlots(computeMonthsInYear, year1, month1, year0, month0);
}

export { computeIntlDaysInMonth, computeIntlDaysInYear, computeIntlEpochMilli, createArithmeticCalendar, createGregoryAlignedCalendar, createIntlScrapedCalendar, createIntlScrapedCalendarData, unixEpochJulianDay };
