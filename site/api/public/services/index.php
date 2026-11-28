<?php

declare(strict_types=1);

require_once __DIR__ . '/../../../app/bootstrap.php';

json_response([
    'ok' => true,
    'services' => public_services(),
]);
