<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title><?= isset($pageTitle) ? htmlspecialchars($pageTitle) . ' - Looply' : 'Looply - Buy. Sell. Swap. Repeat.' ?></title>

<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css">

<script src="https://cdn.tailwindcss.com"></script>
<script>
    tailwind.config = {
        theme: {
            extend: {
                colors: {
                    'looply-dark': '#1F4D3F',
                    'looply-light': '#5FA37A',
                    'looply-cream': '#F7F6EF',
                    'looply-black': '#1E1E1E',
                },
                fontFamily: {
                    sans: ['Poppins', 'sans-serif'],
                },
            },
        },
    };
</script>

<style>
    body { font-family: 'Poppins', sans-serif; }
</style>
