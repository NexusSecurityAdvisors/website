// The parts of posthog-js this site uses. Everything else (replay, surveys, flags, toolbar, web vitals,
// dead clicks) is left out, and nothing is fetched later: the no-external build has no script loader.
import posthog from "posthog-js/dist/module.slim.no-external";
import { AnalyticsExtensions as A, ErrorTrackingExtensions as E } from "posthog-js/dist/extension-bundles";
import "posthog-js/dist/exception-autocapture";

window.nsaPosthog = {
  posthog,
  extensions: {
    autocapture: A.autocapture,
    historyAutocapture: A.historyAutocapture,
    heatmaps: A.heatmaps,
    exceptionObserver: E.exceptionObserver,
    exceptions: E.exceptions,
  },
};
