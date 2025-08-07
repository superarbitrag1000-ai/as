<?php
header('Content-Type: application/json');

// Ваш секретный ключ reCAPTCHA (второй ключ)
$secretKey = "6LcZY4crAAAAAG4p7Aqm4nSPTpvYJqyFou2pdsEA"; 

// Получаем токен от клиента
$token = $_POST['token'] ?? '';
$action = $_POST['action'] ?? '';

if (empty($token)) {
    echo json_encode(['success' => false, 'error' => 'Token is missing']);
    exit;
}

// Проверка токена с Google
$url = 'https://www.google.com/recaptcha/api/siteverify';
$data = [
    'secret' => $secretKey,
    'response' => $token
];

$options = [
    'http' => [
        'header' => "Content-type: application/x-www-form-urlencoded\r\n",
        'method' => 'POST',
        'content' => http_build_query($data)
    ]
];

$context = stream_context_create($options);
$response = file_get_contents($url, false, $context);
$result = json_decode($response);

if (!$result || !$result->success || $result->action !== $action || $result->score < 0.7) {
    echo json_encode([
        'success' => false,
        'error' => 'reCAPTCHA verification failed',
        'details' => $result
    ]);
    exit;
}

// Если проверка пройдена
echo json_encode(['success' => true]);
?>