namespace ChatWeb.Services;

public static class FileUpload
{
    public static async Task<string> Upload(IFormFile file)
    {
        var allowedExtensions = new[] { ".jpg", ".png", ".jpeg", ".gif" };
        var ext = Path.GetExtension(file.FileName).ToLower();

        if (!allowedExtensions.Contains(ext))
        {
            throw new Exception("File không hợp lệ");
        }

        var uploadFolder = Path.Combine(Directory.GetCurrentDirectory(),
        "wwwroot", "upload");
        if (!Directory.Exists(uploadFolder))
        {
            Directory.CreateDirectory(uploadFolder);
        }
        var fileName = Guid.NewGuid().ToString() + Path.GetExtension(file.FileName);
        var filePath = Path.Combine(uploadFolder, fileName);
        await using var stream = new FileStream(filePath, FileMode.Create);
        await file.CopyToAsync(stream);
        return fileName;
    }
}
