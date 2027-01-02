import {Input} from 'autotests/pageObjects/components';
import {Main as MainRoute} from 'autotests/routes/pageRoutes';
import {createSelector} from 'autotests/selectors';
import {Page} from 'e2ed';
import {waitForAllRequestsComplete} from 'e2ed/actions';
import {setReadonlyProperty} from 'e2ed/utils';

import type {Language} from 'autotests/types';
import type {GetParamsType, Selector} from 'e2ed/types';

type RouteParams = GetParamsType<MainRoute>;
type CustomPageParams = Partial<RouteParams> | undefined;

/**
 * Timeout of waiting for all requests complete after `DOMContentLoaded`: less than the navigation timeout,
 * so that the waiting (with the list of not complete requests) fails before the step of navigation.
 */
const allRequestsCompleteTimeout = 20_000;

/**
 * Prefixes of URLs of requests that are not waited for when the page is loaded: trackers, ads, telemetry,
 * silent sign-in and video streams (some of them are never complete, or start again and again).
 */
const notWaitedUrlPrefixes: readonly string[] = [
  'https://assets.msn.com/',
  'https://browser.events.data.msn.com/',
  'https://c.bing.com/c.gif',
  'https://c.msn.com/c.gif',
  'https://ib.adnxs.com/',
  'https://img-s-msn-com.akamaized.net/',
  'https://login.live.com/',
  'https://login.microsoftonline.com/',
  'https://m.adnxs.com/',
  'https://prod-streaming-video-msn-com.akamaized.net/',
  'https://px.ads.linkedin.com/',
  'https://rewards.bing.com/widget/',
  'https://scripts.clarity.ms/',
  'https://srtb.msn.com/',
  'https://th.bing.com/th?id=',
  'https://trc.taboola.com/',
  'https://v.clarity.ms/',
  'https://www.bing.com/aes/',
  'https://www.bing.com/api/v2/mediation/tracking',
  'https://www.bing.com/fd/auth/',
  'https://www.bing.com/identity/',
  'https://www.bing.com/ipv6test/',
  'https://www.bing.com/rewardsapp/',
  'https://www.bing.com/th?id=',
  'https://www.bing.com/web/xlsc.aspx',
  'https://www.clarity.ms/',
  'https://www2.bing.com/ipv6test/',
  'https://y.clarity.ms/',
  'https://z.clarity.ms/',
];

/**
 * The Main (index) page.
 */
export class Main extends Page<CustomPageParams> {
  /**
   * Page navigation timeout.
   */
  static override readonly navigationTimeout = 23_000;

  /**
   * Body selector.
   */
  readonly body: Selector = createSelector('body');

  /**
   * Header selector (the first `<header>`: blocks of the page may have their own headers).
   */
  readonly header: Selector = createSelector('header').nth(0);

  /**
   * Page language.
   */
  readonly language!: Language;

  /**
   * Search input.
   */
  readonly searchInput: Input = new Input('q');

  /**
   * Current value of search query.
   */
  get searchQuery(): Promise<string> {
    return this.searchInput.value;
  }

  getRoute(): MainRoute {
    const {language} = this;

    return new MainRoute({language});
  }

  override init(this: Main): void {
    const {language = 'de'} = this.pageParams ?? {};

    setReadonlyProperty(this, 'language', language);
  }

  /**
   * Type text into a search input.
   */
  typeIntoSearchInput(text: string): Promise<void> {
    return this.searchInput.type(text);
  }

  override async waitForPageLoaded(): Promise<void> {
    await this.waitForDomContentLoaded();

    await waitForAllRequestsComplete(
      ({url}) => !notWaitedUrlPrefixes.some((prefix) => url.startsWith(prefix)),
      {
        maxIntervalBetweenRequestsInMs: this.maxIntervalBetweenRequestsInMs,
        timeout: allRequestsCompleteTimeout,
      },
    );
  }
}
