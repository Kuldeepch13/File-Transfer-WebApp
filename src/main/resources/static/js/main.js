"use strict";

var usernamePage = document.querySelector("#username-page");
var chatPage = document.querySelector("#chat-page");
var usernameForm = document.querySelector("#usernameForm");
var messageForm = document.querySelector("#messageForm");
var messageInput = document.querySelector("#message");
var messageArea = document.querySelector("#messageArea");
var connectingElement = document.querySelector(".connecting");

var stompClient = null;
var username = null;
//mycode
var password = null;

var colors = [
  "#2196F3",
  "#32c787",
  "#00BCD4",
  "#ff5652",
  "#ffc107",
  "#ff85af",
  "#FF9800",
  "#39bbb0",
  "#fcba03",
  "#fc0303",
  "#de5454",
  "#b9de54",
  "#54ded7",
  "#54ded7",
  "#1358d6",
  "#d611c6",
];

function connect(event) {
  username = document.querySelector("#name").value.trim();
  password = document.querySelector("#password").value;
  if (username) {
    //Enter your password
    if (password == "hello") {
      usernamePage.classList.add("hidden");
      chatPage.classList.remove("hidden");

      var socket = new SockJS("/websocket");
      stompClient = Stomp.over(socket);

      stompClient.connect({}, onConnected, onError);
    } else {
      let mes = document.getElementById("mes");
      mes.innerText = "Wrong password";
    }
  }
  event.preventDefault();
}

function onConnected() {
  // Subscribe to the Public Topic
  stompClient.subscribe("/topic/public", onMessageReceived);

  // Tell your username to the server
  stompClient.send(
    "/app/chat.register",
    {},
    JSON.stringify({ sender: username, type: "JOIN" })
  );

  connectingElement.classList.add("hidden");
}

function onError(error) {
  connectingElement.textContent =
    "Could not connect to WebSocket! Please refresh the page and try again or contact your administrator.";
  connectingElement.style.color = "red";
}

async function uploadFile(file) {
  let formData = new FormData();
  formData.append("file", file);

  try {
    let response = await fetch('/files/upload', {
      method: 'POST',
      body: formData
    });

    if (response.ok) {
      let result = await response.json(); // Now expecting JSON response
      return result;
    } else {
      console.error('Upload failed:', response.statusText);
      return null;
    }
  } catch (error) {
    console.error('Upload error:', error);
    return null;
  }
}

async function send(event) {
  event.preventDefault();
  
  var messageContent = messageInput.value.trim();
  var fileInput = document.getElementById("fileInput");
  var file = fileInput ? fileInput.files[0] : null;

  if ((messageContent || file) && stompClient) {
    var chatMessage = {
      sender: username,
      type: file ? "FILE" : "CHAT"
    };

    if (file) {
      // Show uploading message
      displayUploadingMessage();
      
      let uploadResult = await uploadFile(file);
      if (uploadResult && uploadResult.url) {
        chatMessage.content = JSON.stringify({
          url: uploadResult.url,
          viewUrl: uploadResult.viewUrl,
          filename: uploadResult.filename,
          size: uploadResult.size
        });
        fileInput.value = ''; // Clear file input after upload
        
        // Remove uploading message
        removeUploadingMessage();
      } else {
        removeUploadingMessage();
        alert('File upload failed. Please try again.');
        return; // Don't send if upload failed
      }
    } else {
      chatMessage.content = messageContent;
    }

    stompClient.send("/app/chat.send", {}, JSON.stringify(chatMessage));
    messageInput.value = '';
  }
}

function displayUploadingMessage() {
  var uploadingElement = document.createElement("li");
  uploadingElement.classList.add("event-message");
  uploadingElement.id = "uploading-message";
  uploadingElement.innerHTML = "<p>📤 Uploading file...</p>";
  messageArea.appendChild(uploadingElement);
  messageArea.scrollTop = messageArea.scrollHeight;
}

function removeUploadingMessage() {
  var uploadingMessage = document.getElementById("uploading-message");
  if (uploadingMessage) {
    uploadingMessage.remove();
  }
}

/**
 * Handles the received message and updates the chat interface accordingly.
 * @param {Object} payload - The payload containing the message data.
 */
function onMessageReceived(payload) {
  var message = JSON.parse(payload.body);
  var messageElement = document.createElement("li");

  if (message.type === "JOIN") {
    messageElement.classList.add("event-message");
    message.content = message.sender + " joined!";
  } else if (message.type === "LEAVE") {
    messageElement.classList.add("event-message");
    message.content = message.sender + " left!";
  } else {
    messageElement.classList.add("chat-message");

    var avatarElement = document.createElement("i");
    var avatarText = document.createTextNode(message.sender[0]);
    avatarElement.appendChild(avatarText);
    avatarElement.style["background-color"] = getAvatarColor(message.sender);

    messageElement.appendChild(avatarElement);

    var usernameElement = document.createElement("span");
    var usernameText = document.createTextNode(message.sender);
    usernameElement.appendChild(usernameText);
    messageElement.appendChild(usernameElement);
    usernameElement.style["color"] = getAvatarColor(message.sender);

    if (message.type === "FILE") {
      try {
        var fileInfo = JSON.parse(message.content);
        var filename = fileInfo.filename || "Unknown file";
        var fileUrl = fileInfo.url;
        var viewUrl = fileInfo.viewUrl || fileUrl;
        var fileSize = fileInfo.size ? formatFileSize(fileInfo.size) : "";

        var fileContainer = document.createElement("div");
        fileContainer.style.marginTop = "8px";
        fileContainer.style.padding = "10px";
        fileContainer.style.backgroundColor = "rgba(255, 255, 255, 0.1)";
        fileContainer.style.borderRadius = "8px";
        fileContainer.style.border = "1px solid rgba(255, 255, 255, 0.2)";

        // Check if it's an image
        if (filename.match(/\.(jpg|jpeg|png|gif|webp)$/i)) {
          var img = document.createElement("img");
          img.src = viewUrl;
          img.style.maxWidth = "300px";
          img.style.maxHeight = "200px";
          img.style.borderRadius = "8px";
          img.style.display = "block";
          img.style.marginBottom = "5px";
          img.onclick = function() { window.open(viewUrl, '_blank'); };
          img.style.cursor = "pointer";
          img.onerror = function() {
            console.error('Failed to load image:', viewUrl);
            this.style.display = 'none';
          };
          fileContainer.appendChild(img);
        }

        // File info
        var fileInfoDiv = document.createElement("div");
        fileInfoDiv.style.display = "flex";
        fileInfoDiv.style.alignItems = "center";
        fileInfoDiv.style.justifyContent = "space-between";

        var fileNameSpan = document.createElement("span");
        fileNameSpan.textContent = "📎 " + filename;
        fileNameSpan.style.color = "#ffffff";
        fileNameSpan.style.fontSize = "14px";

        if (fileSize) {
          var fileSizeSpan = document.createElement("span");
          fileSizeSpan.textContent = fileSize;
          fileSizeSpan.style.color = "#cccccc";
          fileSizeSpan.style.fontSize = "12px";
          fileInfoDiv.appendChild(fileNameSpan);
          fileInfoDiv.appendChild(fileSizeSpan);
        } else {
          fileInfoDiv.appendChild(fileNameSpan);
        }

        fileContainer.appendChild(fileInfoDiv);

        // Download link
        var downloadLink = document.createElement("a");
        downloadLink.href = fileUrl;
        downloadLink.textContent = "⬇️ Download";
        downloadLink.download = filename;
        downloadLink.style.color = "#4CAF50";
        downloadLink.style.fontSize = "12px";
        downloadLink.style.textDecoration = "none";
        downloadLink.style.marginTop = "5px";
        downloadLink.style.display = "inline-block";
        downloadLink.style.padding = "4px 8px";
        downloadLink.style.backgroundColor = "rgba(76, 175, 80, 0.2)";
        downloadLink.style.borderRadius = "4px";
        downloadLink.onclick = function(e) {
          e.preventDefault();
          window.open(fileUrl, '_blank');
        };
        fileContainer.appendChild(downloadLink);

        messageElement.appendChild(fileContainer);
      } catch (e) {
        console.error('Error parsing file info:', e);
        console.log('Raw message content:', message.content);
        // Fallback to old format
        var link = document.createElement("a");
        link.href = message.content;
        link.textContent = "📎 Download File";
        link.target = "_blank";
        link.style.color = "#ffffff";
        messageElement.appendChild(link);
      }
    } else {
      // Handle regular text messages
      var textElement = document.createElement("p");
      var messageText = document.createTextNode(message.content);
      textElement.appendChild(messageText);
      messageElement.appendChild(textElement);
    }
  }

  if (message.sender === username) {
    messageElement.classList.add("own-message");
  }

  messageArea.appendChild(messageElement);
  messageArea.scrollTop = messageArea.scrollHeight;
}

function formatFileSize(bytes) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function getAvatarColor(messageSender) {
  var hash = 0;
  for (var i = 0; i < messageSender.length; i++) {
    hash = 31 * hash + messageSender.charCodeAt(i);
  }

  var index = Math.abs(hash % colors.length);
  return colors[index];
}

usernameForm.addEventListener("submit", connect, true);
messageForm.addEventListener("submit", send, true);