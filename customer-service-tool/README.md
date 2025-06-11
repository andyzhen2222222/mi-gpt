# Customer Service Tool - Cdiscount Integration (Demo)

This application provides a demonstration of a customer service tool that integrates with the Cdiscount marketplace (via the Octopia API) to allow sellers to view and reply to customer discussions.

## Features (Cdiscount Only Demo)

*   View a list of customer discussions from Cdiscount.
*   Filter discussions by status (Open, Closed, All, etc.).
*   View the message history for a selected discussion.
*   Send replies to customer discussions.

## Prerequisites

*   Node.js (version 16 or later recommended)
*   npm (usually comes with Node.js)
*   Valid Cdiscount Marketplace Seller Account with API access (Octopia API).

## Setup and Configuration

1.  **Clone the Repository:**
    If you haven't already, clone the main repository that contains this tool.

2.  **Navigate to the Tool's Directory:**
    ```bash
    cd path/to/your-repo/customer-service-tool
    ```

3.  **Install Dependencies:**
    If this is the first time or dependencies have changed:
    ```bash
    npm install
    ```

4.  **Set Environment Variables:**
    This tool requires API credentials for your Cdiscount seller account. You need to obtain your `Client ID`, `Client Secret`, and `Seller ID` from the Octopia developer portal or your Cdiscount seller interface.

    Set these as environment variables before running the application. You can do this in your terminal, through your IDE's launch configuration (e.g., VS Code's `launch.json`), or by using a `.env` file.

    **Required Variables:**
    *   `CDISCOUNT_CLIENT_ID`: Your Octopia API Client ID.
    *   `CDISCOUNT_CLIENT_SECRET`: Your Octopia API Client Secret.
    *   `CDISCOUNT_SELLER_ID`: Your Seller ID.

    **Example using a `.env` file (Recommended for development):**
    a. Create a file named `.env` in the `customer-service-tool` directory.
    b. Add your credentials to it:
        ```
        CDISCOUNT_CLIENT_ID="your_actual_client_id"
        CDISCOUNT_CLIENT_SECRET="your_actual_client_secret"
        CDISCOUNT_SELLER_ID="your_actual_seller_id"
        # PORT=3001 # Optional: Uncomment to use a different port
        ```
    c. If you use a `.env` file, ensure `dotenv` is installed (`npm install dotenv`) and the application loads it (the provided code in `src/index.ts` should do this if `dotenv` is installed).

    **Important:** Keep your API credentials secure. If using a `.env` file, ensure it's listed in your `.gitignore` file.

## Running the Application

1.  **Build the TypeScript Code:**
    This compiles the TypeScript files in `src` to JavaScript in `dist`.
    ```bash
    npm run build
    ```

2.  **Start the Server:**
    This runs the compiled JavaScript code.
    ```bash
    npm start
    ```
    The server will typically start on `http://localhost:3000`.

3.  **Development Mode (Optional):**
    To run the server with automatic restarts when code changes (using `nodemon` and `ts-node`):
    ```bash
    npm run dev
    ```
    This mode is useful during development as it often doesn't require a manual build step after every change.

4.  **Access the Application:**
    Open your web browser and navigate to `http://localhost:3000` (or the port specified if you configured one).

## Using the Tool

*   The main page will display a list of discussions.
*   Use the "Status" filter and "Refresh" button to update the discussion list.
*   Click on a discussion in the left panel to view its messages in the right panel.
*   Use the text area at the bottom of the right panel to type and send your reply.

## Troubleshooting

*   **Authentication Errors:** If you see errors related to authentication or token fetching in the server logs, double-check that your `CDISCOUNT_CLIENT_ID`, `CDISCOUNT_CLIENT_SECRET`, and `CDISCOUNT_SELLER_ID` are correctly set and that your account has API access.
*   **API Endpoint Errors:** The current version uses assumed API endpoints based on documentation. If specific API calls fail (e.g., fetching discussions, sending replies) and credentials are correct, the Octopia API might have different endpoint paths than assumed. Refer to the Octopia Postman collection or technical documentation for the exact endpoint specifications.
*   Check the server logs (in your terminal) and the browser's developer console (usually F12) for error messages.

EOF
