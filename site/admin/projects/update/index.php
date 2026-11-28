<?php

declare(strict_types=1);

if (isset($_POST['id'])) {
    $_GET['id'] = $_POST['id'];
}

require __DIR__ . '/../edit.php';
