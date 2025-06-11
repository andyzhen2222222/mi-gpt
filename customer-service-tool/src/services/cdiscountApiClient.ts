import axios, { AxiosInstance, AxiosError, AxiosRequestConfig } from 'axios';

// Constants
const TOKEN_URL = 'https://auth.octopia-io.net/auth/realms/maas/protocol/openid-connect/token';
const API_BASE_URL = 'https://api.octopia-io.net'; // Assumed base URL

// Interfaces
interface OctopiaToken {
  access_token: string;
  expires_in: number;
  refresh_expires_in: number;
  token_type: string;
  'not-before-policy': number;
  scope: string;
}

export interface DiscussionSearchParams {
  pageNumber?: number;
  pageSize?: number;
  creationDateFrom?: string; // YYYY-MM-DD
  creationDateTo?: string;   // YYYY-MM-DD
  status?: 'OPEN' | 'CLOSED' | 'PENDING_SELLER_RESPONSE' | 'ALL'; // Assuming some common statuses
  orderReference?: string;
  // Add other potential filter params here based on documentation glimpses
}

export interface DiscussionMessage {
  id: string;
  author: string; // e.g., 'CUSTOMER', 'SELLER'
  content: string;
  createdAt: string; // ISO 8601 date string
  attachments?: any[]; // Define attachment structure later
}

export interface Discussion {
  id: string;
  orderReference?: string;
  status: string;
  subject?: string;
  createdAt: string; // ISO 8601 date string
  lastMessage: DiscussionMessage;
  messages?: DiscussionMessage[]; // Optionally populated when fetching a single discussion
}

export interface PaginatedDiscussions {
  items: Discussion[];
  totalItems: number;
  totalPages: number;
  currentPage: number;
}

export interface ReplyPayload {
  content: string;
  // attachments?: any[]; // Define attachment structure later
}

// Configuration (to be provided by user via environment variables or a config file)
const CLIENT_ID = process.env.CDISCOUNT_CLIENT_ID || 'YOUR_CDISCOUNT_CLIENT_ID';
const CLIENT_SECRET = process.env.CDISCOUNT_CLIENT_SECRET || 'YOUR_CDISCOUNT_CLIENT_SECRET';
const SELLER_ID = process.env.CDISCOUNT_SELLER_ID || 'YOUR_CDISCOUNT_SELLER_ID';

// State for token caching
let currentToken: string | null = null;
let tokenExpiryTime: number | null = null;

/**
 * Fetches a new access token from Octopia or returns a cached one.
 */
async function getAccessToken(): Promise<string> {
  if (currentToken && tokenExpiryTime && Date.now() < tokenExpiryTime) {
    console.log('Using cached Cdiscount token');
    return currentToken;
  }

  if (CLIENT_ID === 'YOUR_CDISCOUNT_CLIENT_ID' || CLIENT_SECRET === 'YOUR_CDISCOUNT_CLIENT_SECRET') {
    const warning = 'Missing Cdiscount API credentials (CLIENT_ID or CLIENT_SECRET). API calls will fail.';
    console.warn(warning);
    // For a demo, we might want to proceed with a mocked token or let it fail clearly.
    // Throwing an error here would stop the app from even trying if not configured.
    // For now, let it try to get a token, which will fail, to make it obvious.
  }

  console.log('Requesting new Cdiscount access token...');
  try {
    const params = new URLSearchParams();
    params.append('grant_type', 'client_credentials');
    params.append('client_id', CLIENT_ID);
    params.append('client_secret', CLIENT_SECRET);

    const response = await axios.post<OctopiaToken>(TOKEN_URL, params, {
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
    });

    const tokenData = response.data;
    currentToken = tokenData.access_token;
    tokenExpiryTime = Date.now() + (tokenData.expires_in - 300) * 1000; // 5 min buffer
    console.log('Successfully obtained new Cdiscount access token.');
    return currentToken;
  } catch (error) {
    const axiosError = error as AxiosError;
    if (axiosError.response) {
      console.error('Error fetching Cdiscount access token:', axiosError.response.status, axiosError.response.data);
    } else {
      console.error('Error fetching Cdiscount access token:', axiosError.message);
    }
    // Propagate a more specific error or handle as per application strategy
    throw new Error(`Failed to fetch Cdiscount access token. Status: ${axiosError.response?.status}`);
  }
}

/**
 * Creates an Axios instance pre-configured with base URL and interceptors for auth.
 */
const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
});

apiClient.interceptors.request.use(
  async (config: AxiosRequestConfig): Promise<AxiosRequestConfig> => {
    // Ensure headers object exists
    if (!config.headers) {
      config.headers = {};
    }
    // Don't add auth header to token request itself or if Authorization is already set
    if (!config.url?.includes(TOKEN_URL) && !config.headers.Authorization) {
      try {
        const token = await getAccessToken();
        config.headers.Authorization = `Bearer ${token}`;
      } catch (tokenError) {
        console.error("Failed to get access token for request", tokenError);
        // Optionally, you could prevent the request from being made if token is essential
        return Promise.reject(new Error("Failed to acquire access token for API call."));
      }

      if (SELLER_ID === 'YOUR_CDISCOUNT_SELLER_ID') {
        console.warn('Missing Cdiscount SELLER_ID. API calls might fail or return data for an unexpected seller.');
      }
      config.headers['X-Seller-Id'] = SELLER_ID;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  },
);

/**
 * Fetches discussions based on search parameters.
 * ASSUMED ENDPOINT: GET /v2/discussions/search
 */
export async function getDiscussions(params: DiscussionSearchParams = {}): Promise<PaginatedDiscussions> {
  const endpoint = '/v2/discussions/search'; // ASSUMED ENDPOINT
  console.log(`Fetching discussions from ${endpoint} with params:`, params);

  if (CLIENT_ID === 'YOUR_CDISCOUNT_CLIENT_ID') {
    console.warn('Using placeholder Cdiscount Client ID. API call will be mocked.');
    return {
      items: [{
        id: "mock-discussion-123",
        orderReference: "ORDER_ABC",
        status: "OPEN",
        subject: "Inquiry about product X",
        createdAt: new Date().toISOString(),
        lastMessage: {
            id: "msg-1",
            author: "CUSTOMER",
            content: "Hello, I have a question.",
            createdAt: new Date().toISOString(),
        }
      }],
      totalItems: 1,
      totalPages: 1,
      currentPage: params.pageNumber || 1,
    };
  }

  try {
    const response = await apiClient.get<PaginatedDiscussions>(endpoint, { params });
    return response.data;
  } catch (error) {
    const axiosError = error as AxiosError;
    if (axiosError.response) {
      console.error(`Error fetching discussions from ${endpoint}:`, axiosError.response.status, axiosError.response.data);
    } else {
      console.error(`Error fetching discussions from ${endpoint}:`, axiosError.message);
    }
    throw error; // Re-throw for higher-level handling
  }
}

/**
 * Fetches a single discussion and its messages by ID.
 * ASSUMED ENDPOINT: GET /v2/discussions/{discussionId}
 */
export async function getDiscussionById(discussionId: string): Promise<Discussion> {
  const endpoint = `/v2/discussions/${discussionId}`; // ASSUMED ENDPOINT
  console.log(`Fetching discussion by ID from ${endpoint}`);

   if (CLIENT_ID === 'YOUR_CDISCOUNT_CLIENT_ID') {
    console.warn('Using placeholder Cdiscount Client ID. API call will be mocked.');
    return {
        id: discussionId,
        orderReference: "ORDER_XYZ",
        status: "OPEN",
        subject: "Follow up on product Y",
        createdAt: new Date().toISOString(),
        lastMessage: { id: "msg-1", author: "CUSTOMER", content: "Any updates?", createdAt: new Date().toISOString()},
        messages: [
            { id: "msg-1", author: "CUSTOMER", content: "Any updates?", createdAt: new Date().toISOString()}
        ]
      };
  }

  try {
    const response = await apiClient.get<Discussion>(endpoint);
    return response.data;
  } catch (error) {
    const axiosError = error as AxiosError;
     if (axiosError.response) {
      console.error(`Error fetching discussion ${discussionId}:`, axiosError.response.status, axiosError.response.data);
    } else {
      console.error(`Error fetching discussion ${discussionId}:`, axiosError.message);
    }
    throw error;
  }
}


/**
 * Sends a reply to a specific discussion.
 * ASSUMED ENDPOINT: POST /v2/discussions/{discussionId}/messages
 */
export async function replyToDiscussion(discussionId: string, payload: ReplyPayload): Promise<DiscussionMessage> {
  const endpoint = `/v2/discussions/${discussionId}/messages`; // ASSUMED ENDPOINT
  console.log(`Replying to discussion ${discussionId} at ${endpoint} with message: "${payload.content}"`);

  if (CLIENT_ID === 'YOUR_CDISCOUNT_CLIENT_ID') {
    console.warn('Using placeholder Cdiscount Client ID. API call will be mocked.');
    return {
        id: "mock-reply-" + Date.now(),
        author: "SELLER",
        content: payload.content,
        createdAt: new Date().toISOString()
    };
  }

  try {
    const response = await apiClient.post<DiscussionMessage>(endpoint, payload);
    return response.data;
  } catch (error) {
    const axiosError = error as AxiosError;
    if (axiosError.response) {
      console.error(`Error replying to discussion ${discussionId} at ${endpoint}:`, axiosError.response.status, axiosError.response.data);
    } else {
      console.error(`Error replying to discussion ${discussionId} at ${endpoint}:`, axiosError.message);
    }
    throw error; // Re-throw for higher-level handling
  }
}

export default {
  getAccessToken,
  getDiscussions,
  getDiscussionById,
  replyToDiscussion,
};

// Basic test function (call manually or in a test script if needed)
// async function testCdiscountApi() {
//   console.log("Attempting to test Cdiscount API client...");
//   if (CLIENT_ID === 'YOUR_CDISCOUNT_CLIENT_ID' || CLIENT_SECRET === 'YOUR_CDISCOUNT_CLIENT_SECRET' || SELLER_ID === 'YOUR_CDISCOUNT_SELLER_ID') {
//     console.warn('MISSING CREDENTIALS: Please configure actual Cdiscount API credentials in environment variables (CDISCOUNT_CLIENT_ID, CDISCOUNT_CLIENT_SECRET, CDISCOUNT_SELLER_ID) to test API calls.');
//     console.log("Using mocked responses for getDiscussions and replyToDiscussion due to missing credentials.");
//     const mockedDiscussions = await getDiscussions({ pageNumber: 1, pageSize: 5 });
//     console.log("Mocked discussions response:", mockedDiscussions);
//     if (mockedDiscussions.items.length > 0) {
//       const firstDiscussionId = mockedDiscussions.items[0].id;
//       const mockedReply = await replyToDiscussion(firstDiscussionId, { content: "This is a test reply from the mock." });
//       console.log("Mocked reply response:", mockedReply);
//     }
//     return;
//   }

//   try {
//     console.log("Fetching discussions (live call)...");
//     const discussions = await getDiscussions({ pageSize: 5, status: 'ALL' });
//     console.log('Fetched Discussions:', JSON.stringify(discussions, null, 2));

//     if (discussions.items && discussions.items.length > 0) {
//       const discussionToTest = discussions.items[0];
//       console.log(`Fetching details for discussion ID: ${discussionToTest.id}`);
//       const detailedDiscussion = await getDiscussionById(discussionToTest.id);
//       console.log('Detailed Discussion:', JSON.stringify(detailedDiscussion, null, 2));

//       console.log(`Attempting to reply to discussion ID: ${discussionToTest.id}`);
//       const replyResponse = await replyToDiscussion(discussionToTest.id, { content: "Hello from automated test!" });
//       console.log('Reply Response:', JSON.stringify(replyResponse, null, 2));
//     } else {
//       console.log("No discussions found to test reply.");
//     }
//   } catch (error) {
//     const err = error as Error;
//     console.error('Test Cdiscount API call failed:', err.message);
//     if ((err as any).response) {
//       console.error("Error response data:", (err as any).response.data);
//     }
//   }
// }

// Uncomment to run a manual test when this file is executed directly (e.g., node dist/services/cdiscountApiClient.js)
// if (require.main === module) {
//   testCdiscountApi().catch(e => console.error("Test run failed:", e));
// }
