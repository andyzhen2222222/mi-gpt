document.addEventListener('DOMContentLoaded', () => {
    const discussionsContainer = document.getElementById('discussions-container');
    const messagesContainer = document.getElementById('messages-container');
    const replyForm = document.getElementById('reply-form');
    const replyContentInput = document.getElementById('reply-content');
    const statusFilter = document.getElementById('status-filter');
    const refreshButton = document.getElementById('refresh-discussions');

    let currentSelectedDiscussionId = null;

    function renderError(container, message) {
        container.innerHTML = `<div class="error">${message}</div>`;
    }

    function showLoading(container) {
        container.innerHTML = `<div class="loading">Loading...</div>`;
    }

    async function fetchDiscussions(forceRefresh = false) {
        showLoading(discussionsContainer);
        const selectedStatus = statusFilter.value;
        let url = `/api/discussions?status=${selectedStatus}&pageSize=20&pageNumber=1`;
        if (forceRefresh) {
            url += '&forceRefresh=true';
        }

        try {
            const response = await fetch(url);
            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.message || `Failed to fetch discussions: ${response.status}`);
            }
            const paginatedDiscussions = await response.json();
            renderDiscussions(paginatedDiscussions.items || []);
        } catch (error) {
            console.error('Error fetching discussions:', error);
            renderError(discussionsContainer, error.message);
        }
    }

    function renderDiscussions(discussions) {
        if (!discussionsContainer) return;
        discussionsContainer.innerHTML = ''; // Clear previous
        if (discussions.length === 0) {
            discussionsContainer.innerHTML = '<p>No discussions found.</p>';
            return;
        }
        discussions.forEach(discussion => {
            const item = document.createElement('div');
            item.classList.add('discussion-item');
            item.dataset.id = discussion.id;
            item.innerHTML = `
                <strong>${discussion.subject || discussion.orderReference || 'No Subject'}</strong><br>
                <small>Last: ${discussion.lastMessage?.content?.substring(0, 50)}...</small><br>
                <small>Status: ${discussion.status} | Updated: ${new Date(discussion.lastMessage?.createdAt || discussion.createdAt).toLocaleString()}</small>
            `;
            item.addEventListener('click', () => {
                document.querySelectorAll('.discussion-item').forEach(el => el.classList.remove('active'));
                item.classList.add('active');
                loadDiscussionDetail(discussion.id);
            });
            discussionsContainer.appendChild(item);
        });
    }

    async function loadDiscussionDetail(discussionId) {
        currentSelectedDiscussionId = discussionId;
        showLoading(messagesContainer);
        replyForm.classList.add('hidden');

        try {
            const response = await fetch(`/api/discussions/${discussionId}`);
            if (!response.ok) {
                 const errorData = await response.json();
                throw new Error(errorData.message || `Failed to fetch discussion details: ${response.status}`);
            }
            const discussion = await response.json();
            renderMessages(discussion.messages || [discussion.lastMessage].filter(Boolean)); // Show last message if no full list
            replyForm.classList.remove('hidden');
            replyContentInput.value = ''; // Clear previous reply
        } catch (error) {
            console.error('Error loading discussion details:', error);
            renderError(messagesContainer, error.message);
        }
    }

    function renderMessages(messages) {
        if (!messagesContainer) return;
        messagesContainer.innerHTML = ''; // Clear previous
        if (!messages || messages.length === 0) {
            messagesContainer.innerHTML = '<p>No messages in this discussion yet.</p>';
            return;
        }
        messages.sort((a,b) => new Date(a.createdAt) - new Date(b.createdAt)).forEach(message => {
            const messageDiv = document.createElement('div');
            messageDiv.classList.add('message');
            messageDiv.classList.add(message.author?.toLowerCase() === 'customer' ? 'customer' : 'seller'); // Crude author check

            const authorDiv = document.createElement('div');
            authorDiv.classList.add('author');
            authorDiv.textContent = message.author || 'Unknown';

            const contentDiv = document.createElement('div');
            contentDiv.classList.add('content');
            contentDiv.textContent = message.content;

            const timestampDiv = document.createElement('div');
            timestampDiv.classList.add('timestamp');
            timestampDiv.textContent = new Date(message.createdAt).toLocaleString();

            messageDiv.appendChild(authorDiv);
            messageDiv.appendChild(contentDiv);
            messageDiv.appendChild(timestampDiv);
            messagesContainer.appendChild(messageDiv);
        });
        messagesContainer.scrollTop = messagesContainer.scrollHeight; // Scroll to bottom
    }

    replyForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (!currentSelectedDiscussionId || !replyContentInput.value.trim()) {
            alert('Please select a discussion and enter a message.');
            return;
        }

        const content = replyContentInput.value.trim();
        try {
            const response = await fetch(`/api/discussions/${currentSelectedDiscussionId}/reply`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ content })
            });
            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.message || `Failed to send reply: ${response.status}`);
            }
            const newMessages = await response.json();
            // Instead of just adding the new message, reload the whole discussion for consistency
            // This handles cases where API might return full updated message list or just the new one.
            // For a more sophisticated app, might merge optimistically.
            loadDiscussionDetail(currentSelectedDiscussionId);
            replyContentInput.value = ''; // Clear input
        } catch (error) {
            console.error('Error sending reply:', error);
            alert(`Error sending reply: ${error.message}`);
        }
    });

    if (refreshButton && statusFilter) {
        refreshButton.addEventListener('click', () => fetchDiscussions(true));
        statusFilter.addEventListener('change', () => fetchDiscussions(false));
    }

    // Initial load
    fetchDiscussions();
});
