import handlebars from 'handlebars';
import i18next from 'i18next';
import icalGenerator from 'ical-generator';
import moment from 'moment-timezone';
import { getConfig } from "./lib/config.js";
import { IEvent } from "./models/Event.js";
import Log from "./models/Log.js";
import { darken, generateGradientCSS, getPatternURL, lighten } from "./util/theme-helpers.js";

const config = getConfig();
const domain = config.general.domain;
const siteName = config.general.site_name;

// LOGGING
export function addToLog(process: string, status: string, message: string) {
  const logEntry = {
    status,
    process,
    message,
    timestamp: new Date(),
  };
  new Log(logEntry).save().catch(() => {
    console.log("Error saving log entry!");
  });
}

export function exportIcal(events: IEvent | IEvent[], calendarName?: string) {  // Ical -> ICal
  // Create a new icalGenerator... generator
  const cal = icalGenerator({
    name: calendarName || siteName,
    timezone: 'UTC'
  });

  const eventArray = Array.isArray(events) ? events : [events];
  eventArray.forEach(event => {
    cal.createEvent({
      start: moment.tz(event.start, event.timezone),
      end: moment.tz(event.end, event.timezone),
      timezone: event.timezone,
      summary: event.name,
      description: event.description,
      organizer: {
        name: event.hostName || "Anonymous",
        email: event.creatorEmail || 'anonymous@anonymous.com',
      },
      location: event.location,
      url: 'https://' + domain + '/' + event.id
    });
  });

  return cal.toString();
}

interface I18nHelpers {
  t: (key: string, options?: object) => string;
  tn: (key: string, options?: object) => string;
  count?: number;
}

export function getI18nHelpers(): I18nHelpers {
  return {
    t: function(key: string, options?: object) {
      const translation = i18next.t(key, { ...this, ...options });
      const template = handlebars.compile(translation);
      return template(this);
    },
    tn: function(key: string, options?: object) {
      const translation = i18next.t(key, { count: this.count, ...options });
      const template = handlebars.compile(translation);
      return template(this);
    }
  };
}

export function getThemeHelpers() {
  return {
    darken: (color: string, percent: number) => {
      return darken(color, percent);
    },
    lighten: (color: string, percent: number) => {
      return lighten(color, percent);
    },
    generateGradientCSS: (gradient: any) => {
      return generateGradientCSS(gradient);
    },
    getPatternURL: (pattern: string) => {
      return getPatternURL(pattern);
    },
    eq: (a: any, b: any) => {
      return a === b;
    },
    divide: (a: number, b: number) => {
      return a / b;
    },
    concat: (...args: any[]) => {
      // Remove the last argument which is the Handlebars options object
      return args.slice(0, -1).join('');
    }
  };
}
