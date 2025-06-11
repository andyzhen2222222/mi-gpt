import express, { Request, Response } from 'express';
import path from 'path';
import discussionService from './services/discussionService'; // Assuming correct path

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json()); // For parsing application/json in request bodies
app.use(express.static(path.join(__dirname, '..', 'public'))); // Serve static files (HTML, CSS, client-side JS)

// API Routes
app.get('/api/discussions', async (req: Request, res: Response) => {
  try {
    // Convert query params to appropriate types for discussionService.loadDiscussions
    const { pageNumber, pageSize, status, orderReference, creationDateFrom, creationDateTo } = req.query;
    const params = {
      pageNumber: pageNumber ? parseInt(pageNumber as string, 10) : undefined,
      pageSize: pageSize ? parseInt(pageSize as string, 10) : undefined,
      status: status as any, // Cast to any, cdiscountApiClient will handle validation if necessary
      orderReference: orderReference as string | undefined,
      creationDateFrom: creationDateFrom as string | undefined,
      creationDateTo: creationDateTo as string | undefined,
    };
    // Filter out undefined params to keep it clean
    const filteredParams = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined));

    const paginatedDiscussions = await discussionService.loadDiscussions(filteredParams, req.query.forceRefresh === 'true');
    res.json(paginatedDiscussions);
  } catch (error) {
    console.error('API Error fetching discussions:', error);
    res.status(500).json({ message: 'Failed to fetch discussions', error: (error as Error).message });
  }
});

app.get('/api/discussions/:id', async (req: Request, res: Response) => {
  try {
    const discussion = await discussionService.getDiscussionDetails(req.params.id, req.query.forceRefresh === 'true');
    if (discussion) {
      res.json(discussion);
    } else {
      res.status(404).json({ message: 'Discussion not found' });
    }
  } catch (error) {
    console.error(`API Error fetching discussion ${req.params.id}:`, error);
    res.status(500).json({ message: 'Failed to fetch discussion details', error: (error as Error).message });
  }
});

app.post('/api/discussions/:id/reply', async (req: Request, res: Response) => {
  try {
    const { content } = req.body;
    if (!content) {
      return res.status(400).json({ message: 'Reply content is required' });
    }
    const replyMessage = await discussionService.postReply(req.params.id, content);
    res.status(201).json(replyMessage);
  } catch (error) {
    console.error(`API Error posting reply to discussion ${req.params.id}:`, error);
    res.status(500).json({ message: 'Failed to post reply', error: (error as Error).message });
  }
});

// Serve the main HTML page
app.get('/', (req: Request, res: Response) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

// Start server
app.listen(PORT, () => {
  console.log(`Customer service tool server running on http://localhost:${PORT}`);
  console.log('Available API endpoints:');
  console.log('  GET /api/discussions - Fetch discussion list (use query params like pageNumber, pageSize, status)');
  console.log('  GET /api/discussions/:id - Fetch specific discussion details');
  console.log('  POST /api/discussions/:id/reply - Post a reply (body: { "content": "your message" })');
  console.log('--------------------------------------------------------------------');
  console.log('To test Cdiscount integration, ensure these ENV variables are set:');
  console.log('  CDISCOUNT_CLIENT_ID');
  console.log('  CDISCOUNT_CLIENT_SECRET');
  console.log('  CDISCOUNT_SELLER_ID');
  console.log('If not set, the Cdiscount API client will use mocked responses.');
  console.log('--------------------------------------------------------------------');

});
