import cdiscountApiClient, {
  Discussion,
  DiscussionMessage,
  DiscussionSearchParams,
  PaginatedDiscussions,
  ReplyPayload,
} from './cdiscountApiClient';

// In-memory store for discussions
// For a real app, this would be a database.
const discussionsStore: Map<string, Discussion> = new Map();
let lastFetchedParams: DiscussionSearchParams | null = null;
let lastPaginatedResult: PaginatedDiscussions | null = null;

/**
 * Fetches discussions from Cdiscount API and stores them.
 * Uses cached results if params are the same, unless forceRefresh is true.
 */
export async function loadDiscussions(
  params: DiscussionSearchParams = { pageNumber: 1, pageSize: 20, status: 'ALL' },
  forceRefresh: boolean = false
): Promise<PaginatedDiscussions> {
  // Basic caching to avoid refetching identical list immediately
  if (
    !forceRefresh &&
    lastPaginatedResult &&
    JSON.stringify(lastFetchedParams) === JSON.stringify(params)
  ) {
    console.log('DiscussionService: Returning cached discussion list.');
    return lastPaginatedResult;
  }

  console.log('DiscussionService: Fetching discussions from Cdiscount API with params:', params);
  try {
    const paginatedDiscussions = await cdiscountApiClient.getDiscussions(params);
    // Clear store for new full list, or implement more complex merging if needed
    // For simplicity, new full fetch replaces the store's main list.
    // Individual discussion details might still be fetched separately.
    if (params.pageNumber === 1 || !params.pageNumber) { // If it's the first page, clear old items
        discussionsStore.clear();
    }
    paginatedDiscussions.items.forEach(discussion => {
      discussionsStore.set(discussion.id, discussion);
    });
    lastFetchedParams = params;
    lastPaginatedResult = paginatedDiscussions;
    console.log(`DiscussionService: Loaded ${paginatedDiscussions.items.length} discussions into store.`);
    return paginatedDiscussions;
  } catch (error) {
    console.error('DiscussionService: Error loading discussions', error);
    throw error;
  }
}

/**
 * Retrieves all discussions currently in the store.
 * For UI, typically call loadDiscussions first.
 */
export function getAllDiscussionsFromStore(): Discussion[] {
  return Array.from(discussionsStore.values());
}

/**
 * Retrieves a single discussion by ID, fetching from API if not in store or if forced.
 */
export async function getDiscussionDetails(
  discussionId: string,
  forceRefresh: boolean = false
): Promise<Discussion | undefined> {
  if (!forceRefresh && discussionsStore.has(discussionId)) {
    const discussion = discussionsStore.get(discussionId);
    // If we only have summary, fetch full details (e.g., all messages)
    if (discussion && (!discussion.messages || discussion.messages.length === 0) && discussion.lastMessage){
        console.log(`DiscussionService: Discussion ${discussionId} found in store but lacks full messages, fetching details.`)
    } else if (discussion) {
      console.log(`DiscussionService: Returning cached details for discussion ${discussionId}.`);
      return discussion;
    }
  }

  console.log(`DiscussionService: Fetching details for discussion ${discussionId} from Cdiscount API.`);
  try {
    const detailedDiscussion = await cdiscountApiClient.getDiscussionById(discussionId);
    if (detailedDiscussion) {
      discussionsStore.set(detailedDiscussion.id, detailedDiscussion); // Update store with full details
    }
    return detailedDiscussion;
  } catch (error) {
    console.error(`DiscussionService: Error fetching details for discussion ${discussionId}`, error);
    throw error;
  }
}

/**
 * Posts a reply to a discussion.
 */
export async function postReply(
  discussionId: string,
  replyContent: string
): Promise<DiscussionMessage> {
  console.log(`DiscussionService: Posting reply to discussion ${discussionId}.`);
  const payload: ReplyPayload = { content: replyContent };
  try {
    const replyMessage = await cdiscountApiClient.replyToDiscussion(discussionId, payload);
    // Optionally, update the discussion in the store with the new message
    const discussion = discussionsStore.get(discussionId);
    if (discussion) {
      if (!discussion.messages) {
        discussion.messages = [];
      }
      discussion.messages.push(replyMessage);
      discussion.lastMessage = replyMessage; // Update last message
      discussionsStore.set(discussionId, discussion);
    } else {
        // If discussion wasn't in store, we might want to fetch it to include the new reply
        await getDiscussionDetails(discussionId, true);
    }
    return replyMessage;
  } catch (error) {
    console.error(`DiscussionService: Error posting reply to discussion ${discussionId}`, error);
    throw error;
  }
}

export default {
  loadDiscussions,
  getAllDiscussionsFromStore,
  getDiscussionDetails,
  postReply,
};
